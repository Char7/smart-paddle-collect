const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const { LatencyTest, StabilityTest, StillTest, percentile } = require(path.join(root, "tests_mode.js"));
const model = require(path.join(root, "model.json"));
const rules = require(path.join(root, "coach_rules.json"));

function parseFixtureRows(name) {
  const text = fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8");
  const rows = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    rows.push(line.split(",").map(Number));
  }
  return rows;
}

// 1. test_latency_from_fixture
(function test_latency_from_fixture() {
  const rows = parseFixtureRows("topspin_p2_1.csv");
  let tMs = 1000;
  const lt = new LatencyTest({ model, rules, now: () => tMs });

  for (let i = 0; i < rows.length; i += 9) {
    const batch = rows.slice(i, i + 9);
    const events = lt.feed(batch, tMs);
    if (events.length > 0) {
      lt.markDisplayed();
    }
    tMs += 90;
  }

  const out = lt.finish();
  assert.equal(out.summary.n, 6);
  assert.ok(out.summary.median_ms >= 550 && out.summary.median_ms <= 800,
    "expected median_ms in [550, 800], got " + out.summary.median_ms);
  assert.equal(out.pass, false); // n = 6 < 20
  assert.ok(typeof out.csv === "string" && out.csv.length > 0);
})();

// 2. test_latency_pass_needs_20
(function test_latency_pass_needs_20() {
  const rows = parseFixtureRows("topspin_p2_1.csv"); // 6 swings
  let tMs = 1000;
  const lt = new LatencyTest({ model, rules, now: () => tMs });

  // Feed 4 repeats with continuous timestamps (>20 swings)
  let tOffset = 0;
  let sOffset = 0;
  for (let rep = 0; rep < 4; rep++) {
    const baseT = rows[0][0];
    const baseS = rows[0][1];
    const repRows = rows.map((r) => [
      tOffset + (r[0] - baseT) + 1000000,
      sOffset + (r[1] - baseS) + 1,
      r[2], r[3], r[4], r[5], r[6], r[7]
    ]);
    tOffset = repRows[repRows.length - 1][0] - 1000000 + 50000;
    sOffset = repRows[repRows.length - 1][1] + 5;

    for (let i = 0; i < repRows.length; i += 9) {
      const events = lt.feed(repRows.slice(i, i + 9), tMs);
      if (events.length > 0) lt.markDisplayed();
      tMs += 90;
    }
  }

  const out = lt.finish();
  assert.ok(out.summary.n >= 20, "expected >=20 swings, got " + out.summary.n);
  assert.ok(out.summary.p95_ms <= 1000, "expected p95 <= 1000, got " + out.summary.p95_ms);
  assert.equal(out.pass, true);
})();

// 3. test_stability_counts_lost
(function test_stability_counts_lost() {
  let tMs = 1000;
  const st = new StabilityTest({ durationS: 300, now: () => tMs });
  const pktNos = [1, 2, 5, 6]; // lost = 2 (packets 3, 4)
  let tUs = 1000000;
  let sNo = 1;
  for (const p of pktNos) {
    st.addPacket(p);
    const batch = [];
    for (let k = 0; k < 9; k++) {
      batch.push([tUs, sNo++, 0.05, 0.04, 0.99, 0, 0, 0]);
      tUs += 10000;
    }
    st.feed(batch, tMs);
    tMs += 90;
  }
  st.onInfo("# boot=ESP_RST_POWERON batt_pct=88 batt_mv=4100");
  const out = st.finish();
  assert.equal(out.summary.received, 4);
  assert.equal(out.summary.lost, 2);
  assert.ok(out.summary.mean_rate_hz >= 95 && out.summary.mean_rate_hz <= 105,
    "rate=" + out.summary.mean_rate_hz);
  assert.equal(out.summary.boot_lines.length, 1);
  assert.equal(out.pass, true);
})();

// 4. test_still_zero_for_flat_fixture
(function test_still_zero_for_flat_fixture() {
  const rows = parseFixtureRows("ref_flat.csv");
  let tMs = 1000;
  const still = new StillTest({ phase: "still", durationS: 30, rules, now: () => tMs });
  for (let i = 0; i < rows.length; i += 9) {
    still.feed(rows.slice(i, i + 9), tMs);
    tMs += 90;
  }
  const out = still.finish();
  assert.equal(out.summary.counted_swings, 0);
  assert.equal(out.pass, true);
})();

// 5. test_still_counts_real_swings
(function test_still_counts_real_swings() {
  const rows = parseFixtureRows("topspin_p2_1.csv");
  let tMs = 1000;
  const hand = new StillTest({ phase: "hand", durationS: 30, rules, now: () => tMs });
  for (let i = 0; i < rows.length; i += 9) {
    hand.feed(rows.slice(i, i + 9), tMs);
    tMs += 90;
  }
  const out = hand.finish();
  assert.ok(out.summary.counted_swings > 0, "expected counted_swings > 0");
  assert.ok(out.summary.segmenter_peaks >= out.summary.counted_swings);
  assert.equal(out.pass, false);
})();

// 5b. test_still_warmup_peak_counts_as_segmenter_peak_only
(function test_still_warmup_peak_counts_as_segmenter_peak_only() {
  const still = new StillTest({ phase: "hand", durationS: 30, rules, now: () => 1000 });
  let fed = 0;
  still.seg = { push: () => (fed++ === 0 ? [{ tS: 0.5, gyroPeak: 900, accPeak: 5 }] : []) };
  still.feed([[0, 0, 0, 0, 1, 0, 0, 0], [10000, 1, 0, 0, 1, 0, 0, 0]], 1000);
  const out = still.finish();
  assert.equal(out.summary.segmenter_peaks, 1, "a peak inside warmup is still a raw segmenter peak");
  assert.equal(out.summary.counted_swings, 0, "a peak inside warmup is never a counted swing");
})();

// 6. test_percentile_matches_numpy
(function test_percentile_matches_numpy() {
  assert.ok(Math.abs(percentile([1, 2, 3, 4], 95) - 3.85) < 1e-9);
  assert.ok(Math.abs(percentile([10, 20, 30], 50) - 20) < 1e-9);
})();

console.log("OK tests_mode (6 tests)");
