// Tests for apps_script/Code.gs loaded into a vm sandbox with fake GAS services.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const codePath = path.join(__dirname, "..", "apps_script", "Code.gs");

function makeHarness(opts = {}) {
  const token = opts.token !== undefined ? opts.token : "secret-token-123456789012345";
  const folderId = opts.folderId || "root-folder-1";
  const sheets = new Map();
  const driveFiles = new Map();
  let nextFileId = 1;
  const lockEvents = [];

  function makeSheet(name) {
    const rows = [];
    return {
      getName: () => name,
      getLastRow: () => rows.length,
      getDataRange: () => ({
        getValues: () => rows.map((r) => r.slice())
      }),
      appendRow: (arr) => { rows.push(arr.slice()); },
      _rows: rows
    };
  }

  const fakeSpreadsheet = {
    getSheetByName: (name) => sheets.get(name) || null,
    insertSheet: (name) => {
      const s = makeSheet(name);
      sheets.set(name, s);
      return s;
    }
  };

  function makeFolder(id, name) {
    const subs = new Map();
    const files = [];
    return {
      getId: () => id,
      getName: () => name,
      getFoldersByName: (subName) => {
        const hit = subs.has(subName) ? [subs.get(subName)] : [];
        let idx = 0;
        return {
          hasNext: () => idx < hit.length,
          next: () => hit[idx++]
        };
      },
      createFolder: (subName) => {
        const sf = makeFolder("sub-" + subName, subName);
        subs.set(subName, sf);
        return sf;
      },
      createFile: (fileName, content, mimeType) => {
        const fid = "drv-" + (nextFileId++);
        const f = {
          getId: () => fid,
          getName: () => fileName,
          getBlob: () => ({ getDataAsString: () => String(content) }),
          _content: String(content),
          _mimeType: mimeType
        };
        driveFiles.set(fid, f);
        files.push(f);
        return f;
      },
      _subs: subs,
      _files: files
    };
  }

  const rootFolder = makeFolder(folderId, "collect-root");

  const propsMap = new Map();
  if (token !== null) propsMap.set("TOKEN", token);
  propsMap.set("FOLDER_ID", folderId);

  const sandbox = {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => fakeSpreadsheet
    },
    DriveApp: {
      getFolderById: (id) => {
        if (id !== folderId) throw new Error("Folder not found: " + id);
        return rootFolder;
      },
      getFileById: (id) => {
        if (!driveFiles.has(id)) throw new Error("File not found: " + id);
        return driveFiles.get(id);
      }
    },
    LockService: {
      getScriptLock: () => ({
        waitLock: (ms) => { lockEvents.push(["waitLock", ms]); },
        releaseLock: () => { lockEvents.push(["releaseLock"]); }
      })
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (propsMap.has(k) ? propsMap.get(k) : null),
        setProperty: (k, v) => { propsMap.set(k, String(v)); }
      })
    },
    ContentService: {
      MimeType: { JSON: "application/json" },
      createTextOutput: (txt) => {
        const out = {
          _txt: String(txt),
          _mime: null,
          setMimeType: (m) => { out._mime = m; return out; },
          getContent: () => out._txt
        };
        return out;
      }
    },
    Utilities: {
      formatDate: (d, tz, fmt) => {
        const iso = d.toISOString();
        if (fmt === "yyyyMMdd-HHmmss") {
          return iso.slice(0, 10).replace(/-/g, "") + "-" + iso.slice(11, 19).replace(/:/g, "");
        }
        return iso;
      }
    },
    MimeType: { PLAIN_TEXT: "text/plain", CSV: "text/csv" }
  };

  vm.createContext(sandbox);
  const src = fs.readFileSync(codePath, "utf8");
  vm.runInContext(src, sandbox);

  function post(payload) {
    const out = sandbox.doPost({
      postData: { contents: JSON.stringify(payload) }
    });
    return JSON.parse(out.getContent());
  }

  return { sandbox, post, sheets, driveFiles, rootFolder, lockEvents, token };
}

// Fail fast if Code.gs doesn't exist yet
assert.ok(fs.existsSync(codePath), "missing apps_script/Code.gs");

(function test_ping() {
  const h = makeHarness();
  const r = h.post({ action: "ping", token: h.token });
  assert.deepEqual(r, { ok: true, version: "collect-api-1" });
})();

(function test_bad_token() {
  const h = makeHarness();
  const r = h.post({ action: "ping", token: "wrong-token" });
  assert.equal(r.ok, false);
  assert.equal(r.error, "unauthorized");

  const r2 = h.post({ action: "unknown", token: h.token });
  assert.equal(r2.ok, false);
  assert.equal(r2.error, "bad_action");
})();

(function test_upload_names_sequentially() {
  const h = makeHarness();
  const r1 = h.post({
    action: "upload",
    token: h.token,
    upload_id: "u-1",
    kind: "file",
    meta: { technique: "topspin", player: "p1", age_group: "child", actual_strokes: 6, rows: 1000, duration_s: 10, rate_hz: 100, detected: 6, lost_packets: 0, gap_count: 0, max_gap_s: 0, resets: 0, device: "Android", app_version: "v1" },
    csv: "# technique=topspin\n1,1,0,0,1,0,0,0\n"
  });
  assert.equal(r1.ok, true);
  assert.equal(r1.file, "topspin_p1_1.csv");
  assert.equal(r1.duplicate, false);

  const r2 = h.post({
    action: "upload",
    token: h.token,
    upload_id: "u-2",
    kind: "file",
    meta: { technique: "topspin", player: "p1", age_group: "child", actual_strokes: 6, rows: 1000, duration_s: 10, rate_hz: 100, detected: 6, lost_packets: 0, gap_count: 0, max_gap_s: 0, resets: 0, device: "Android", app_version: "v1" },
    csv: "# technique=topspin\n2,2,0,0,1,0,0,0\n"
  });
  assert.equal(r2.ok, true);
  assert.equal(r2.file, "topspin_p1_2.csv");
  assert.equal(r2.duplicate, false);
  assert.equal(h.sheets.get("files")._rows.length, 3); // header + 2 rows
})();

(function test_duplicate_upload_id_returns_same_file() {
  const h = makeHarness();
  const body = {
    action: "upload",
    token: h.token,
    upload_id: "dup-uuid-1",
    kind: "file",
    meta: { technique: "push", player: "p3", age_group: "child", actual_strokes: 6, rows: 950 },
    csv: "# push\n1,1,0,0,1,0,0,0\n"
  };
  const r1 = h.post(body);
  const r2 = h.post(body);
  assert.equal(r1.ok, true);
  assert.equal(r1.file, "push_p3_1.csv");
  assert.equal(r1.duplicate, false);

  assert.equal(r2.ok, true);
  assert.equal(r2.file, "push_p3_1.csv");
  assert.equal(r2.drive_id, r1.drive_id);
  assert.equal(r2.duplicate, true);
  assert.equal(h.sheets.get("files")._rows.length, 2); // header + 1 row only
})();

(function test_summary_counts() {
  const h = makeHarness();
  h.post({ action: "upload", token: h.token, upload_id: "s1", kind: "file", meta: { technique: "topspin", player: "p1" }, csv: "a" });
  h.post({ action: "upload", token: h.token, upload_id: "s2", kind: "file", meta: { technique: "topspin", player: "p1" }, csv: "b" });
  h.post({ action: "upload", token: h.token, upload_id: "s3", kind: "file", meta: { technique: "block", player: "p3" }, csv: "c" });
  h.post({ action: "upload", token: h.token, upload_id: "s4", kind: "ref", meta: { technique: "ref_flat", player: "", ref_ok: true }, csv: "d" });

  const sum = h.post({ action: "summary", token: h.token });
  assert.equal(sum.ok, true);
  assert.deepEqual(sum.counts, {
    p1: { topspin: 2 },
    p3: { block: 1 }
  });
})();

(function test_list_and_file_roundtrip() {
  const h = makeHarness();
  const csvBody = "# technique=flick player=p4\n100,1,0.1,0.2,0.9,10,20,30\n";
  const up = h.post({
    action: "upload",
    token: h.token,
    upload_id: "l1",
    kind: "file",
    meta: { technique: "flick", player: "p4", age_group: "child", actual_strokes: 6 },
    csv: csvBody
  });
  const lst = h.post({ action: "list", token: h.token });
  assert.equal(lst.ok, true);
  assert.equal(lst.files.length, 1);
  assert.equal(lst.files[0].file, "flick_p4_1.csv");
  assert.equal(lst.files[0].drive_id, up.drive_id);
  assert.equal(lst.files[0].player, "p4");
  assert.equal(lst.files[0].technique, "flick");
  assert.equal(lst.files[0].age_group, "child");
  assert.equal(lst.files[0].actual_strokes, 6);

  const got = h.post({ action: "file", token: h.token, drive_id: up.drive_id });
  assert.equal(got.ok, true);
  assert.equal(got.csv, csvBody);

  // since in future returns empty
  const future = h.post({ action: "list", token: h.token, since: "2099-01-01T00:00:00Z" });
  assert.equal(future.ok, true);
  assert.equal(future.files.length, 0);
})();

(function test_list_since_works_when_sheet_returns_date_cells() {
  const h = makeHarness();
  h.post({ action: "upload", token: h.token, upload_id: "d1", kind: "file", meta: { technique: "push", player: "p1" }, csv: "a" });
  // Real Sheets auto-converts the ISO timestamp in column A into a Date object
  h.sheets.get("files")._rows[1][0] = new Date("2026-12-08T03:00:00Z");
  const before = h.post({ action: "list", token: h.token, since: "2026-12-08T02:00:00Z" });
  assert.equal(before.files.length, 1);
  assert.equal(before.files[0].time, "2026-12-08T03:00:00.000Z");
  const after = h.post({ action: "list", token: h.token, since: "2026-12-08T04:00:00Z" });
  assert.equal(after.files.length, 0);
})();

(function test_rejected_and_bench_store_rows_only() {
  const h = makeHarness();
  const rRej = h.post({
    action: "upload",
    token: h.token,
    upload_id: "rej-1",
    kind: "rejected",
    meta: { technique: "attack", player: "p1", reason: "ble_drop", rows: 200, lost_packets: 5, device: "Android" }
  });
  assert.equal(rRej.ok, true);
  assert.equal(h.driveFiles.size, 0);
  assert.equal(h.sheets.get("rejected")._rows.length, 2);

  const rBench = h.post({
    action: "upload",
    token: h.token,
    upload_id: "bench-1",
    kind: "bench",
    meta: { device: "Pixel", model_name: "rf_v2", size_bytes: 1024000, p50_ms: 1.2, p95_ms: 2.5, max_proba_diff: 1e-6 }
  });
  assert.equal(rBench.ok, true);
  assert.equal(h.driveFiles.size, 0);
  assert.equal(h.sheets.get("bench")._rows.length, 2);

  const rTest = h.post({
    action: "upload",
    token: h.token,
    upload_id: "tst-1",
    kind: "test",
    meta: { test_type: "latency", player: "p2", device: "Android", model_version: "v1", summary_json: "{\"p95_ms\":680}", pass: true },
    csv: "test-csv\n"
  });
  assert.equal(rTest.ok, true);
  assert.ok(rTest.file.startsWith("test_latency_p2_"), "got: " + rTest.file);
  assert.equal(h.driveFiles.size, 1);
  assert.equal(h.sheets.get("tests")._rows.length, 2);
})();

(function test_uses_lock() {
  const h = makeHarness();
  h.post({
    action: "upload",
    token: h.token,
    upload_id: "lk-1",
    kind: "file",
    meta: { technique: "topspin", player: "p1" },
    csv: "x"
  });
  assert.ok(h.lockEvents.some((e) => e[0] === "waitLock"), "expected waitLock");
  assert.ok(h.lockEvents.some((e) => e[0] === "releaseLock"), "expected releaseLock");
  const lastLock = h.lockEvents[h.lockEvents.length - 1][0];
  assert.equal(lastLock, "releaseLock");
})();

console.log("OK apps_script (9 tests)");
