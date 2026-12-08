// Recording buffer, CSV formatter, and quality checks (port of collect_dashboard/server.py).
// Works in browser globals and Node (module.exports).
(function (root) {
  "use strict";
  var Stream = (typeof require !== "undefined") ? require("./stream.js") : root.Stream;

  var TECHNIQUES = ["topspin", "push", "block", "flick", "attack"];
  var REFS = ["ref_flat", "ref_side", "ref_vertical"];
  var TARGET_FILES = 4;
  var TARGET_STROKES = 6;
  var TWO32 = 4294967296;
  var TWO31 = 2147483648;

  var REF_EXPECT = {
    ref_flat: { axis: 2, sign: 1, desc: "ยางแดงหงายขึ้น วางราบ (az ~ +1 g)" },
    ref_vertical: { axis: 0, sign: -1, desc: "ด้ามอยู่ล่าง ตั้งไม้ (ax ~ -1 g)" },
    ref_side: { axis: 1, sign: 0, desc: "ตะแคง ขอบไม้อยู่ล่าง (|ay| ~ 1 g)" }
  };

  function validatePlayer(s) {
    var v = String(s == null ? "" : s).trim().toLowerCase();
    if (!v) {
      return { ok: false, error: "กรุณาใส่รหัสผู้ตี เช่น p1 (ห้ามใส่ชื่อจริง)" };
    }
    if (!/^p[0-9]+$/.test(v)) {
      return { ok: false, error: "รหัสผู้ตีต้องขึ้นต้นด้วย p ตามด้วยตัวเลขเท่านั้น เช่น p1, p3 (ห้ามใส่ชื่อจริงหรือช่องว่าง)" };
    }
    return { ok: true, value: v };
  }

  function formatNowIso(nowIso) {
    if (typeof nowIso === "function") return String(nowIso());
    if (typeof nowIso === "string" && nowIso) return nowIso;
    var d = new Date();
    function p2(x) { return (x < 10 ? "0" : "") + x; }
    // Local wall-clock time (the phone's timezone), same shape as server.py file_start.
    return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()) +
      "T" + p2(d.getHours()) + ":" + p2(d.getMinutes()) + ":" + p2(d.getSeconds());
  }

  function Recorder(opts) {
    opts = opts || {};
    this.technique = String(opts.technique || "").trim().toLowerCase();
    this.isRef = this.technique.indexOf("ref_") === 0;
    this.player = this.isRef ? "" : String(opts.player || "").trim().toLowerCase();
    this.ageGroup = String(opts.ageGroup || "child").trim().toLowerCase() || "child";
    this.fileStart = formatNowIso(opts.nowIso);
    this.ua = opts.ua ? String(opts.ua).replace(/[\r\n]+/g, " ").slice(0, 80) : "";

    this.rows = [];
    this.lostPackets = 0;
    this.bleDropped = false;
    this.resets = 0;
    this.gapCount = 0;
    this.maxGapS = 0;

    this._prevTimeUs = null;
    this._wrapOffUs = 0;
    this._prevSampleNo = null;
    this._prevHostMs = null;
    this._tUnwrappedUs = [];
  }

  Recorder.prototype.pushRows = function (rows, hostMs) {
    if (!rows || !rows.length) return;
    var nowMs = (hostMs !== undefined && hostMs !== null) ? hostMs : Date.now();
    if (this._prevHostMs !== null && this.rows.length > 0) {
      var gapS = (nowMs - this._prevHostMs) / 1000;
      if (gapS > 1.5) {
        this.gapCount++;
        var roundedGap = Math.round(gapS * 1000) / 1000;
        if (roundedGap > this.maxGapS) this.maxGapS = roundedGap;
      }
    }
    this._prevHostMs = nowMs;

    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var timeUs = Number(r[0]);
      var sampleNo = Number(r[1]);

      if (this._prevTimeUs !== null && timeUs < this._prevTimeUs) {
        var dropUs = this._prevTimeUs - timeUs;
        if (dropUs > TWO31) {
          this._wrapOffUs += TWO32;
        } else {
          this.resets++;
        }
      }
      if (this._prevSampleNo !== null && sampleNo < this._prevSampleNo) {
        if (!(this._prevSampleNo >= 65000 && sampleNo <= 535)) {
          this.resets++;
        }
      }
      this._prevTimeUs = timeUs;
      this._prevSampleNo = sampleNo;
      this._tUnwrappedUs.push(timeUs + this._wrapOffUs);
      this.rows.push([
        timeUs,
        sampleNo,
        Number(r[2]),
        Number(r[3]),
        Number(r[4]),
        Number(r[5]),
        Number(r[6]),
        Number(r[7])
      ]);
    }
  };

  Recorder.prototype.addLost = function (n) {
    var k = Number(n) || 0;
    if (k > 0) this.lostPackets += k;
  };

  Recorder.prototype.markDisconnect = function () {
    this.bleDropped = true;
  };

  Recorder.prototype.stop = function () {
    var n = this.rows.length;
    var baseMeta = {
      technique: this.technique,
      player: this.player,
      age_group: this.ageGroup,
      rows: n,
      duration_s: 0,
      rate_hz: 0,
      detected: 0,
      lost_packets: this.lostPackets,
      gap_count: this.gapCount,
      max_gap_s: this.maxGapS,
      resets: this.resets
    };

    if (n < 50) {
      return {
        ok: false,
        reason: "too_few_rows",
        message: "ข้อมูลน้อยเกินไป (" + n + " แถว ต้องมีอย่างน้อย 50 แถว) จึงไม่บันทึกไฟล์ กรุณาบันทึกใหม่",
        meta: baseMeta
      };
    }

    var t0Us = this._tUnwrappedUs[0];
    var t = new Array(n);
    var vals6 = new Array(n);
    for (var i = 0; i < n; i++) {
      t[i] = (this._tUnwrappedUs[i] - t0Us) * 1e-6;
      vals6[i] = this.rows[i].slice(2, 8);
    }
    var durS = t[n - 1] - t[0];
    baseMeta.duration_s = Math.round(durS * 100) / 100;
    baseMeta.rate_hz = durS > 0 ? Math.round((n / durS) * 10) / 10 : 0;

    if (this.bleDropped) {
      return {
        ok: false,
        reason: "ble_drop",
        message: "บลูทูธหลุดระหว่างบันทึก ข้อมูลขาดช่วง จึงไม่นับไฟล์นี้ กรุณาบันทึกใหม่",
        meta: baseMeta
      };
    }

    if (this.resets > 0) {
      return {
        ok: false,
        reason: "board_reset",
        message: "ตรวจพบบอร์ดรีเซ็ตระหว่างบันทึก (" + this.resets + " ครั้ง) ข้อมูลไม่ต่อเนื่อง กรุณาบันทึกใหม่",
        meta: baseMeta
      };
    }

    try {
      var uniform = Stream.toUniform(t, vals6);
      var seg = Stream.segment(uniform);
      baseMeta.detected = seg.peaks.length;
    } catch (err) {
      return {
        ok: false,
        reason: "analyze_error",
        message: "วิเคราะห์สัญญาณไม่สำเร็จ (" + (err && err.message ? err.message : String(err)) + ") กรุณาบันทึกใหม่",
        meta: baseMeta
      };
    }

    if (this.isRef && REF_EXPECT[this.technique]) {
      var exp = REF_EXPECT[this.technique];
      var meanAcc = [0, 0, 0];
      var meanGyro = [0, 0, 0];
      for (i = 0; i < n; i++) {
        for (var c = 0; c < 3; c++) {
          meanAcc[c] += vals6[i][c];
          meanGyro[c] += vals6[i][3 + c];
        }
      }
      for (c = 0; c < 3; c++) {
        meanAcc[c] /= n;
        meanGyro[c] /= n;
      }
      var maxGyroStd = 0;
      for (c = 0; c < 3; c++) {
        var ss = 0;
        for (i = 0; i < n; i++) {
          var d = vals6[i][3 + c] - meanGyro[c];
          ss += d * d;
        }
        var sd = Math.sqrt(ss / n);
        if (sd > maxGyroStd) maxGyroStd = sd;
      }
      var okAxis = exp.sign !== 0
        ? Math.abs(meanAcc[exp.axis] - exp.sign) < 0.15
        : Math.abs(Math.abs(meanAcc[exp.axis]) - 1) < 0.15;
      var othersMax = 0;
      for (c = 0; c < 3; c++) {
        if (c !== exp.axis) {
          var absO = Math.abs(meanAcc[c]);
          if (absO > othersMax) othersMax = absO;
        }
      }
      baseMeta.ref_mean_acc = meanAcc.map(function (v) { return Math.round(v * 1000) / 1000; });
      baseMeta.ref_ok = Boolean(okAxis && othersMax < 0.2 && maxGyroStd < 3.0 && durS >= 5);
    }

    var lines = new Array(n + 2);
    lines[0] = "# technique=" + this.technique + " player=" + this.player + " file_start=" + this.fileStart;
    lines[1] = "# source=collect-app v1 lost_packets=" + this.lostPackets + " resets=" + this.resets + (this.ua ? " ua=" + this.ua : "");
    for (i = 0; i < n; i++) {
      var row = this.rows[i];
      // Column 0 is the unwrapped board time so it stays monotonic across a u32 wrap.
      lines[i + 2] =
        this._tUnwrappedUs[i] + "," + row[1] + "," +
        row[2].toFixed(5) + "," + row[3].toFixed(5) + "," + row[4].toFixed(5) + "," +
        row[5].toFixed(5) + "," + row[6].toFixed(5) + "," + row[7].toFixed(5);
    }
    var csv = lines.join("\n") + "\n";

    var msg;
    if (this.isRef) {
      msg = baseMeta.ref_ok
        ? "ผ่านเกณฑ์ท่านิ่ง (" + n + " แถว, " + baseMeta.rate_hz + " Hz)"
        : "ท่านิ่งไม่ตรงเกณฑ์ที่คาด กรุณาตรวจการวางไม้แล้วบันทึกใหม่";
    } else if (baseMeta.detected !== TARGET_STROKES) {
      msg = "บันทึกสำเร็จ แต่ตัดสวิงได้ " + baseMeta.detected + " ครั้ง (เป้า " + TARGET_STROKES + " ครั้ง)";
    } else {
      msg = "ผ่านเกณฑ์: ตัดสวิงได้ " + baseMeta.detected + " ครั้ง (" + baseMeta.rate_hz + " Hz)";
    }

    return {
      ok: true,
      message: msg,
      csv: csv,
      meta: baseMeta
    };
  };

  var api = {
    TECHNIQUES: TECHNIQUES,
    REFS: REFS,
    TARGET_FILES: TARGET_FILES,
    TARGET_STROKES: TARGET_STROKES,
    validatePlayer: validatePlayer,
    Recorder: Recorder
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.TECHNIQUES = TECHNIQUES;
    root.REFS = REFS;
    root.TARGET_FILES = TARGET_FILES;
    root.TARGET_STROKES = TARGET_STROKES;
    root.validatePlayer = validatePlayer;
    root.Recorder = Recorder;
    root.RecorderMod = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
