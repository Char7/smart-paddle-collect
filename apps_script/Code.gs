/* Smart Ping Pong Paddle — Collect Backend (Google Apps Script)
 * รับ POST text/plain JSON จากเว็บเก็บข้อมูล (ไม่ใช้ doGet เพื่อไม่ให้ token อยู่ใน URL)
 * Script Properties ที่ต้องตั้ง:
 *   TOKEN     = รหัสลับความยาว >= 24 ตัวอักษร
 *   FOLDER_ID = ID ของโฟลเดอร์ Google Drive ปลายทาง (สคริปต์จะสร้างโฟลเดอร์ย่อย raw/ และ tests/)
 */

var HEADERS = {
  files: [
    "time", "upload_id", "file", "drive_id", "technique", "player", "age_group",
    "actual_strokes", "rows", "duration_s", "rate_hz", "detected",
    "lost_packets", "gap_count", "max_gap_s", "resets", "ref_ok", "device", "app_version"
  ],
  rejected: [
    "time", "upload_id", "technique", "player", "reason", "rows", "lost_packets", "device"
  ],
  tests: [
    "time", "upload_id", "file", "drive_id", "test_type", "player",
    "device", "model_version", "summary_json", "pass"
  ],
  bench: [
    "time", "upload_id", "device", "model_name", "size_bytes", "p50_ms", "p95_ms", "max_proba_diff"
  ]
};

function reply_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function nowIso_() {
  return new Date().toISOString();
}

function sanitizePart_(s) {
  return String(s || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "") || "unknown";
}

function getOrCreateSheet_(ss, name) {
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS[name]);
  }
  return sh;
}

function getRows_(sh) {
  if (!sh || sh.getLastRow() <= 1) return [];
  var vals = sh.getDataRange().getValues();
  return vals.slice(1);
}

function getOrCreateSubfolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parent.createFolder(name);
}

function findDuplicate_(rows, uploadId) {
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][1]) === uploadId) return rows[i];
  }
  return null;
}

function handleUpload_(obj) {
  var uploadId = String(obj.upload_id || "").trim();
  if (!uploadId) return { ok: false, error: "missing_upload_id" };
  var kind = String(obj.kind || "");
  var meta = obj.meta || {};
  var tab = (kind === "file" || kind === "ref") ? "files" : (kind === "test" ? "tests" : kind);
  if (!HEADERS[tab]) return { ok: false, error: "bad_kind" };

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = getOrCreateSheet_(ss, tab);
    var rows = getRows_(sh);
    var dup = findDuplicate_(rows, uploadId);
    if (dup) {
      if (tab === "files" || tab === "tests") {
        return { ok: true, file: String(dup[2]), drive_id: String(dup[3]), duplicate: true };
      }
      return { ok: true, file: "", drive_id: "", duplicate: true };
    }

    var ts = nowIso_();
    if (kind === "rejected") {
      sh.appendRow([
        ts,
        uploadId,
        String(meta.technique || ""),
        String(meta.player || ""),
        String(meta.reason || ""),
        Number(meta.rows || 0),
        Number(meta.lost_packets || 0),
        String(meta.device || "")
      ]);
      return { ok: true, file: "", drive_id: "", duplicate: false };
    }

    if (kind === "bench") {
      sh.appendRow([
        ts,
        uploadId,
        String(meta.device || ""),
        String(meta.model_name || ""),
        Number(meta.size_bytes || 0),
        Number(meta.p50_ms || 0),
        Number(meta.p95_ms || 0),
        Number(meta.max_proba_diff || 0)
      ]);
      return { ok: true, file: "", drive_id: "", duplicate: false };
    }

    var props = PropertiesService.getScriptProperties();
    var folderId = props.getProperty("FOLDER_ID");
    if (!folderId) return { ok: false, error: "missing_folder_id" };
    var rootFolder = DriveApp.getFolderById(folderId);
    var csv = String(obj.csv || "");

    if (kind === "test") {
      var testDir = getOrCreateSubfolder_(rootFolder, "tests");
      var stamp = Utilities.formatDate(new Date(), "Asia/Bangkok", "yyyyMMdd-HHmmss");
      var tType = sanitizePart_(meta.test_type || "test");
      var pl = meta.player ? sanitizePart_(meta.player) : "none";
      var testFileName = "test_" + tType + "_" + pl + "_" + stamp + ".csv";
      var tFile = testDir.createFile(testFileName, csv, "text/csv");
      var tDriveId = tFile.getId();
      sh.appendRow([
        ts,
        uploadId,
        testFileName,
        tDriveId,
        String(meta.test_type || ""),
        String(meta.player || ""),
        String(meta.device || ""),
        String(meta.model_version || ""),
        typeof meta.summary_json === "string" ? meta.summary_json : JSON.stringify(meta.summary || {}),
        Boolean(meta.pass)
      ]);
      return { ok: true, file: testFileName, drive_id: tDriveId, duplicate: false };
    }

    // kind === "file" or "ref"
    var tech = sanitizePart_(meta.technique || "");
    var player = (kind === "ref") ? "" : sanitizePart_(meta.player || "");
    var count = 0;
    for (var i = 0; i < rows.length; i++) {
      var rTech = String(rows[i][4] || "");
      var rPlayer = String(rows[i][5] || "");
      if (kind === "ref") {
        if (rTech === tech) count++;
      } else {
        if (rTech === tech && rPlayer === player) count++;
      }
    }
    var seq = count + 1;
    var fileName = (kind === "ref")
      ? (seq === 1 ? tech + ".csv" : tech + "_" + seq + ".csv")
      : (tech + "_" + player + "_" + seq + ".csv");

    var rawDir = getOrCreateSubfolder_(rootFolder, "raw");
    var dFile = rawDir.createFile(fileName, csv, "text/csv");
    var driveId = dFile.getId();

    sh.appendRow([
      ts,
      uploadId,
      fileName,
      driveId,
      tech,
      player,
      String(meta.age_group || "child"),
      meta.actual_strokes !== undefined && meta.actual_strokes !== null ? Number(meta.actual_strokes) : "",
      Number(meta.rows || 0),
      Number(meta.duration_s || 0),
      Number(meta.rate_hz || 0),
      Number(meta.detected || 0),
      Number(meta.lost_packets || 0),
      Number(meta.gap_count || 0),
      Number(meta.max_gap_s || 0),
      Number(meta.resets || 0),
      meta.ref_ok !== undefined ? Boolean(meta.ref_ok) : "",
      String(meta.device || ""),
      String(meta.app_version || "v1")
    ]);
    return { ok: true, file: fileName, drive_id: driveId, duplicate: false };
  } finally {
    lock.releaseLock();
  }
}

function handleSummary_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("files");
  var rows = getRows_(sh);
  var counts = {};
  for (var i = 0; i < rows.length; i++) {
    var tech = String(rows[i][4] || "");
    var player = String(rows[i][5] || "");
    if (!player || !tech) continue;
    if (!counts[player]) counts[player] = {};
    counts[player][tech] = (counts[player][tech] || 0) + 1;
  }
  return { ok: true, counts: counts };
}

function handleList_(obj) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("files");
  var rows = getRows_(sh);
  var sinceMs = obj.since ? Date.parse(String(obj.since)) : null;
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    // Sheets turns ISO text into a Date cell; convert back so since-filtering keeps working.
    var tStr = Object.prototype.toString.call(r[0]) === "[object Date]"
      ? r[0].toISOString()
      : String(r[0] || "");
    if (sinceMs !== null && isFinite(sinceMs)) {
      var rMs = Date.parse(tStr);
      if (isFinite(rMs) && rMs < sinceMs) continue;
    }
    out.push({
      file: String(r[2] || ""),
      drive_id: String(r[3] || ""),
      player: String(r[5] || ""),
      technique: String(r[4] || ""),
      age_group: String(r[6] || ""),
      actual_strokes: r[7] === "" ? null : Number(r[7]),
      time: tStr
    });
  }
  return { ok: true, files: out };
}

function handleFile_(obj) {
  var driveId = String(obj.drive_id || "").trim();
  if (!driveId) return { ok: false, error: "missing_drive_id" };
  var f = DriveApp.getFileById(driveId);
  return { ok: true, csv: f.getBlob().getDataAsString("UTF-8") };
}

function doPost(e) {
  try {
    var body = (e && e.postData && e.postData.contents) || "";
    var obj;
    try {
      obj = JSON.parse(body);
    } catch (_) {
      return reply_({ ok: false, error: "bad_json" });
    }
    var props = PropertiesService.getScriptProperties();
    var expectedToken = props.getProperty("TOKEN");
    if (!expectedToken || String(obj.token || "") !== expectedToken) {
      return reply_({ ok: false, error: "unauthorized" });
    }
    var action = String(obj.action || "");
    if (action === "ping") return reply_({ ok: true, version: "collect-api-1" });
    if (action === "upload") return reply_(handleUpload_(obj));
    if (action === "summary") return reply_(handleSummary_());
    if (action === "list") return reply_(handleList_(obj));
    if (action === "file") return reply_(handleFile_(obj));
    return reply_({ ok: false, error: "bad_action" });
  } catch (ex) {
    return reply_({ ok: false, error: "server_error", detail: String(ex && ex.message ? ex.message : ex) });
  }
}
