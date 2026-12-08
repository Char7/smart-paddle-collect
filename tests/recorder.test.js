const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const RecorderMod = require(path.join(root, "recorder.js"));
const Stream = require(path.join(root, "stream.js"));

const { TECHNIQUES, REFS, TARGET_FILES, TARGET_STROKES, validatePlayer, Recorder } = RecorderMod;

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

function makeDummyRows(n, startTimeUs = 1000000, startSample = 100) {
  const rows = [];
  for (let i = 0; i < n; i++) {
    rows.push([startTimeUs + i * 10000, startSample + i, 0.05, 0.04, 0.99, 0.1, -0.1, 0.05]);
  }
  return rows;
}

// 1. validatePlayer (Review Focus #4)
(function test_validate_player() {
  assert.deepEqual(validatePlayer(" P1 "), { ok: true, value: "p1" });
  assert.deepEqual(validatePlayer("p12"), { ok: true, value: "p12" });
  for (const bad of ["p 1", "ด.ช.ชัยพร", "", "x1"]) {
    const r = validatePlayer(bad);
    assert.equal(r.ok, false, "expected fail for: " + bad);
    assert.ok(typeof r.error === "string" && /[\u0E00-\u0E7F]/.test(r.error), "expected Thai error for: " + bad);
  }
})();

// 2. CSV roundtrip matches fixture
(function test_csv_roundtrip_matches_fixture() {
  assert.deepEqual(TECHNIQUES, ["topspin", "push", "block", "flick", "attack"]);
  assert.deepEqual(REFS, ["ref_flat", "ref_side", "ref_vertical"]);
  assert.equal(TARGET_FILES, 4);
  assert.equal(TARGET_STROKES, 6);

  const fixtureRows = parseFixtureRows("topspin_p2_1.csv");
  const rec = new Recorder({
    technique: "topspin",
    player: "p2",
    ageGroup: "child",
    nowIso: "2026-12-08T10:00:00"
  });
  let tMs = 1000;
  for (let i = 0; i < fixtureRows.length; i += 9) {
    rec.pushRows(fixtureRows.slice(i, i + 9), tMs);
    tMs += 90;
  }
  const res = rec.stop();
  assert.equal(res.ok, true);
  assert.equal(res.meta.technique, "topspin");
  assert.equal(res.meta.player, "p2");
  assert.equal(res.meta.age_group, "child");
  assert.equal(res.meta.rows, fixtureRows.length);
  assert.equal(res.meta.detected, 6);
  assert.ok(res.meta.rate_hz >= 95 && res.meta.rate_hz <= 105, "rate_hz=" + res.meta.rate_hz);
  assert.ok(typeof res.csv === "string" && !res.csv.includes("\r"), "LF only");

  const lines = res.csv.trimEnd().split("\n");
  assert.ok(lines[0].startsWith("# technique=topspin player=p2 file_start=2026-12-08T10:00:00"));
  assert.ok(lines[1].startsWith("# source=collect-app v1 lost_packets=0 resets=0"));
  const dataLines = lines.slice(2);
  assert.equal(dataLines.length, fixtureRows.length);
  for (let i = 0; i < fixtureRows.length; i++) {
    const vals = dataLines[i].split(",").map(Number);
    assert.equal(vals.length, 8);
    assert.equal(vals[0], fixtureRows[i][0]);
    assert.equal(vals[1], fixtureRows[i][1]);
    for (let k = 2; k < 8; k++) {
      assert.ok(Math.abs(vals[k] - fixtureRows[i][k]) < 1e-5, `row ${i} col ${k}`);
    }
  }
  const parsed = Stream.parseLog(res.csv);
  assert.equal(parsed.rows.length, fixtureRows.length);
})();

// 3. Too few rows (< 50)
(function test_too_few_rows() {
  const rec = new Recorder({ technique: "push", player: "p1", nowIso: "2026-12-08T10:00:00" });
  rec.pushRows(makeDummyRows(49), 1000);
  const res = rec.stop();
  assert.equal(res.ok, false);
  assert.equal(res.reason, "too_few_rows");
  assert.equal(res.csv, undefined);
})();

// 4. BLE disconnect
(function test_ble_drop() {
  const rec = new Recorder({ technique: "block", player: "p1", nowIso: "2026-12-08T10:00:00" });
  rec.pushRows(makeDummyRows(60), 1000);
  rec.markDisconnect();
  const res = rec.stop();
  assert.equal(res.ok, false);
  assert.equal(res.reason, "ble_drop");
})();

// 5. Wraps are not resets, real backwards jumps are (Review Focus #3)
(function test_wraps_are_not_resets() {
  const rows = [];
  let tUs = 4294967295 - 50 * 10000; // starts ~0.5s before u32 wrap
  let sNo = 65500;
  for (let i = 0; i < 120; i++) {
    const curT = (tUs + i * 10000) >>> 0;
    const curS = (sNo + i) & 0xffff;
    rows.push([curT, curS, 0.05, 0.04, 0.99, 0, 0, 0]);
  }
  const recWrap = new Recorder({ technique: "topspin", player: "p1", nowIso: "2026-12-08T10:00:00" });
  recWrap.pushRows(rows, 1000);
  const resWrap = recWrap.stop();
  assert.equal(resWrap.ok, true, "wrap should not fail: " + resWrap.message);
  assert.equal(resWrap.meta.resets, 0);
  assert.ok(resWrap.meta.rate_hz >= 95 && resWrap.meta.rate_hz <= 105, "wrap rate=" + resWrap.meta.rate_hz);
  // CSV column 0 must stay monotonic across the u32 wrap (unwrapped board time)
  const csvTimes = resWrap.csv.split("\n").filter((l) => l && l[0] !== "#").map((l) => Number(l.split(",")[0]));
  assert.equal(csvTimes.length, 120);
  for (let k = 1; k < csvTimes.length; k++) {
    assert.ok(csvTimes[k] > csvTimes[k - 1], "csv time not monotonic at row " + k);
  }
  // Default file_start is local wall-clock time YYYY-MM-DDTHH:MM:SS
  const recNow = new Recorder({ technique: "topspin", player: "p1" });
  const d = new Date();
  assert.match(recNow.fileStart, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
  assert.equal(Number(recNow.fileStart.slice(11, 13)), d.getHours());

  // Real backwards jump of 1,000,000 us -> board_reset
  const rowsReset = makeDummyRows(60, 5000000, 10);
  rowsReset.push(...makeDummyRows(20, 4000000, 70)); // -1,000,000 us (< 2^31)
  const recReset = new Recorder({ technique: "topspin", player: "p1", nowIso: "2026-12-08T10:00:00" });
  recReset.pushRows(rowsReset, 1000);
  const resReset = recReset.stop();
  assert.equal(resReset.ok, false);
  assert.equal(resReset.reason, "board_reset");
  assert.ok(resReset.meta.resets >= 1);

  // sample_no backwards jump that is not u16 wrap -> board_reset
  const rowsSReset = makeDummyRows(60, 1000000, 500);
  rowsSReset.push(...makeDummyRows(10, 1600000, 10)); // prev=559, new=10 -> not wrap
  const recSReset = new Recorder({ technique: "topspin", player: "p1", nowIso: "2026-12-08T10:00:00" });
  recSReset.pushRows(rowsSReset, 1000);
  const resSReset = recSReset.stop();
  assert.equal(resSReset.ok, false);
  assert.equal(resSReset.reason, "board_reset");
})();

// 6. Gap counted via hostMs clock
(function test_gap_counted() {
  const rows = makeDummyRows(120);
  const rec = new Recorder({ technique: "flick", player: "p1", nowIso: "2026-12-08T10:00:00" });
  rec.pushRows(rows.slice(0, 60), 1000);
  rec.pushRows(rows.slice(60), 3000); // 2000 ms gap > 1.5 s
  const res = rec.stop();
  assert.equal(res.ok, true);
  assert.equal(res.meta.gap_count, 1);
  assert.equal(res.meta.max_gap_s, 2);
})();

// 7. Reference pose check
(function test_ref_flat_fixture_ok() {
  const refRows = parseFixtureRows("ref_flat.csv");
  const recOk = new Recorder({ technique: "ref_flat", player: "p1", nowIso: "2026-12-08T10:00:00" });
  recOk.pushRows(refRows, 1000);
  const resOk = recOk.stop();
  assert.equal(resOk.ok, true);
  assert.equal(resOk.meta.player, "");
  assert.equal(resOk.meta.ref_ok, true);
  assert.ok(resOk.csv.startsWith("# technique=ref_flat player= file_start="));

  const recBad = new Recorder({ technique: "ref_vertical", player: "", nowIso: "2026-12-08T10:00:00" });
  recBad.pushRows(refRows, 1000);
  const resBad = recBad.stop();
  assert.equal(resBad.ok, true);
  assert.equal(resBad.meta.ref_ok, false);
})();

console.log("OK recorder (7 tests)");
