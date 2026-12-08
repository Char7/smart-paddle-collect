// Three field tests (spec 5.4): LatencyTest, StabilityTest, StillTest.
// Works in browser globals and Node (module.exports).
(function (root) {
  "use strict";

  // ble.js declares `class PacketCounter` at top level: in a browser that is a global binding,
  // NOT a property of window, so it must be referenced by its bare name.
  /* global PacketCounter */
  var PacketCounterCls = (typeof require !== "undefined") ? require("./ble.js").PacketCounter
    : (typeof PacketCounter !== "undefined" ? PacketCounter : root.PacketCounter);
  var LiveSegmenter = (typeof require !== "undefined") ? require("./live_segmenter.js") : root.LiveSegmenter;
  var Practice = (typeof require !== "undefined") ? require("./practice.js") : root.Practice;
  var predictMod = (typeof require !== "undefined") ? require("./predict.js") : root;

  var TWO32 = 4294967296;
  var TWO31 = 2147483648;
  var ALLOWED = Practice.ALLOWED || ["topspin", "push", "block", "flick", "attack"];

  function defaultNow() {
    if (typeof performance !== "undefined" && typeof performance.now === "function") {
      return performance.now();
    }
    return Date.now();
  }

  function percentile(arr, q) {
    if (!arr || !arr.length) return 0;
    var sorted = arr.slice().sort(function (a, b) { return a - b; });
    var pos = (q / 100) * (sorted.length - 1);
    var lo = Math.floor(pos);
    var hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }

  function clipWindow(win, clip) {
    if (!clip) return win;
    var a = clip.acc_g;
    var g = clip.gyro_dps;
    return win.map(function (r) {
      var o = new Array(6);
      for (var i = 0; i < 3; i++) {
        o[i] = Math.max(-a, Math.min(a, r[i]));
        o[3 + i] = Math.max(-g, Math.min(g, r[3 + i]));
      }
      return o;
    });
  }

  function topAllowedClass(probs, classes) {
    var best = -1;
    for (var i = 0; i < probs.length; i++) {
      if (ALLOWED.indexOf(classes[i]) < 0) continue;
      if (best < 0 || probs[i] > probs[best]) best = i;
    }
    return best >= 0 ? { label: classes[best], conf: probs[best] } : { label: classes[0] || "", conf: probs[0] || 0 };
  }

  function round1(x) { return Math.round(x * 10) / 10; }
  function round2(x) { return Math.round(x * 100) / 100; }

  // 1. LatencyTest (spec 5.4.1)
  function LatencyTest(opts) {
    opts = opts || {};
    this.model = opts.model;
    this.rules = opts.rules || {};
    this.gate = (this.rules && this.rules.swing_gate) || { gyro_min: 180, acc_min: 1.5, warmup_s: 1.0 };
    this.now = opts.now || defaultNow;
    this.seg = new LiveSegmenter();
    this._gridRxMs = new Map();
    this._lastGridIdx = -1;
    this._pending = [];
    this._swings = [];
  }

  LatencyTest.prototype.feed = function (rows, receivedAtMs) {
    if (!rows || !rows.length) return [];
    var rxMs = (receivedAtMs !== undefined && receivedAtMs !== null) ? receivedAtMs : this.now();
    var emittedEvents = [];

    for (var i = 0; i < rows.length; i++) {
      var strokes = this.seg.push(rows[i]);
      var curEnd = this.seg.base + this.seg.gk - 1;
      for (var idx = Math.max(this.seg.base, this._lastGridIdx + 1); idx <= curEnd; idx++) {
        this._gridRxMs.set(idx, rxMs);
      }
      if (curEnd > this._lastGridIdx) this._lastGridIdx = curEnd;
      if (this._gridRxMs.size > 1500) {
        var pruneBefore = curEnd - 1000;
        this._gridRxMs.forEach(function (_v, k, m) { if (k < pruneBefore) m.delete(k); });
      }

      for (var s = 0; s < strokes.length; s++) {
        var st = strokes[s];
        if (!Practice.gateOk(st, this.gate)) continue;
        var t0 = this.now();
        var win = clipWindow(st.win, this.model.train_clip);
        var probs = predictMod.predictProba(this.model, win, this.model.axis_map);
        var top = topAllowedClass(probs, this.model.classes);
        var predictMs = this.now() - t0;
        var peakRxMs = this._gridRxMs.has(st.peakIndex) ? this._gridRxMs.get(st.peakIndex) : rxMs;
        var ev = {
          tS: st.tS,
          label: top.label,
          conf: top.conf,
          gyroPeak: st.gyroPeak,
          accPeak: st.accPeak,
          predict_ms: predictMs,
          peakRxMs: peakRxMs
        };
        this._pending.push(ev);
        emittedEvents.push({
          tS: ev.tS,
          label: ev.label,
          conf: ev.conf,
          gyroPeak: ev.gyroPeak,
          accPeak: ev.accPeak,
          predict_ms: ev.predict_ms
        });
      }
    }
    return emittedEvents;
  };

  LatencyTest.prototype.markDisplayed = function () {
    var dispMs = this.now();
    for (var i = 0; i < this._pending.length; i++) {
      var ev = this._pending[i];
      var p2d = Math.max(0, dispMs - ev.peakRxMs);
      this._swings.push({
        index: this._swings.length + 1,
        tS: ev.tS,
        label: ev.label,
        conf: ev.conf,
        gyroPeak: ev.gyroPeak,
        accPeak: ev.accPeak,
        peak_to_display_ms: p2d,
        predict_ms: ev.predict_ms
      });
    }
    this._pending = [];
  };

  LatencyTest.prototype.finish = function () {
    var p2dArr = this._swings.map(function (s) { return s.peak_to_display_ms; });
    var predArr = this._swings.map(function (s) { return s.predict_ms; });
    var n = this._swings.length;
    var med = n ? round1(percentile(p2dArr, 50)) : 0;
    var p95 = n ? round1(percentile(p2dArr, 95)) : 0;
    var mx = n ? round1(Math.max.apply(null, p2dArr)) : 0;
    var predP95 = n ? round2(percentile(predArr, 95)) : 0;
    var pass = n >= 20 && p95 <= 1000;
    var summary = {
      n: n,
      median_ms: med,
      p95_ms: p95,
      max_ms: mx,
      predict_p95_ms: predP95
    };
    var modelVer = (this.model && this.model.version) || "unknown";
    var lines = [
      "# test_type=latency model_version=" + modelVer + " n=" + n + " median_ms=" + med + " p95_ms=" + p95 + " max_ms=" + mx + " pass=" + pass,
      "swing_index,t_s,label,confidence,gyro_peak_dps,acc_peak_g,peak_to_display_ms,predict_ms"
    ];
    for (var i = 0; i < n; i++) {
      var s = this._swings[i];
      lines.push([
        s.index, s.tS.toFixed(2), s.label, s.conf.toFixed(3),
        s.gyroPeak.toFixed(1), s.accPeak.toFixed(2),
        s.peak_to_display_ms.toFixed(2), s.predict_ms.toFixed(3)
      ].join(","));
    }
    return { summary: summary, pass: pass, csv: lines.join("\n") + "\n" };
  };

  // 2. StabilityTest (spec 5.4.2)
  function StabilityTest(opts) {
    opts = opts || {};
    this.durationS = opts.durationS || 300;
    this.now = opts.now || defaultNow;
    this.counter = new PacketCounterCls();
    this.disconnects = 0;
    this.resets = 0;
    this.bootLines = [];
    this._rows = [];
    this._tUnwrappedUs = [];
    this._prevTimeUs = null;
    this._wrapOffUs = 0;
    this._prevSampleNo = null;
  }

  StabilityTest.prototype.addPacket = function (packetNo) {
    return this.counter.push(packetNo);
  };

  StabilityTest.prototype.markDisconnect = function () {
    this.disconnects++;
  };

  StabilityTest.prototype.onInfo = function (text) {
    var lines = String(text || "").split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i].trim();
      if (!ln) continue;
      if (this.bootLines.indexOf(ln) < 0) this.bootLines.push(ln);
    }
  };

  StabilityTest.prototype.feed = function (rows, _receivedAtMs) {
    if (!rows || !rows.length) return;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var timeUs = Number(r[0]);
      var sampleNo = Number(r[1]);
      if (this._prevTimeUs !== null && timeUs < this._prevTimeUs) {
        if ((this._prevTimeUs - timeUs) > TWO31) {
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
      this._rows.push([
        timeUs, sampleNo,
        Number(r[2]), Number(r[3]), Number(r[4]),
        Number(r[5]), Number(r[6]), Number(r[7])
      ]);
    }
  };

  StabilityTest.prototype.finish = function () {
    var n = this._rows.length;
    var meanRate = 0;
    var minRate10s = 0;
    if (n >= 2) {
      var t0 = this._tUnwrappedUs[0];
      var durS = (this._tUnwrappedUs[n - 1] - t0) * 1e-6;
      if (durS > 0) {
        meanRate = round1(n / durS);
        if (durS < 10) {
          minRate10s = meanRate;
        } else {
          var nFullBuckets = Math.floor(durS / 10);
          var counts = new Array(nFullBuckets).fill(0);
          for (var i = 0; i < n; i++) {
            var b = Math.floor(((this._tUnwrappedUs[i] - t0) * 1e-6) / 10);
            if (b >= 0 && b < nFullBuckets) counts[b]++;
          }
          var minCount = Math.min.apply(null, counts);
          minRate10s = round1(minCount / 10);
        }
      }
    }
    var received = this.counter.received;
    var lost = this.counter.lost;
    var totalPkts = received + lost;
    var lostPct = totalPkts > 0 ? round2((lost / totalPkts) * 100) : 0;
    var pass = meanRate >= 95 && meanRate <= 105;

    var summary = {
      received: received,
      lost: lost,
      lost_pct: lostPct,
      mean_rate_hz: meanRate,
      min_rate_hz_10s: minRate10s,
      disconnects: this.disconnects,
      resets: this.resets,
      boot_lines: this.bootLines.slice()
    };

    var lines = [
      "# test_type=stability duration_target_s=" + this.durationS + " received=" + received + " lost=" + lost + " mean_rate_hz=" + meanRate + " min_rate_hz_10s=" + minRate10s + " disconnects=" + this.disconnects + " resets=" + this.resets + " pass=" + pass
    ];
    for (var j = 0; j < this.bootLines.length; j++) {
      lines.push("# info " + this.bootLines[j]);
    }
    for (var i = 0; i < n; i++) {
      var r = this._rows[i];
      lines.push(
        r[0] + "," + r[1] + "," +
        r[2].toFixed(5) + "," + r[3].toFixed(5) + "," + r[4].toFixed(5) + "," +
        r[5].toFixed(5) + "," + r[6].toFixed(5) + "," + r[7].toFixed(5)
      );
    }
    return { summary: summary, pass: pass, csv: lines.join("\n") + "\n" };
  };

  // 3. StillTest (spec 5.4.3)
  function StillTest(opts) {
    opts = opts || {};
    this.phase = opts.phase || "still";
    this.durationS = opts.durationS || 30;
    this.rules = opts.rules || {};
    this.gate = (this.rules && this.rules.swing_gate) || { gyro_min: 180, acc_min: 1.5, warmup_s: 1.0 };
    this.now = opts.now || defaultNow;
    this.seg = new LiveSegmenter();
    this._startTs = null;
    this._rows = [];
    this.segmenterPeaks = 0;
    this.countedSwings = 0;
  }

  StillTest.prototype.feed = function (rows, _receivedAtMs) {
    if (!rows || !rows.length) return [];
    var countedNow = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      this._rows.push([
        Number(r[0]), Number(r[1]),
        Number(r[2]), Number(r[3]), Number(r[4]),
        Number(r[5]), Number(r[6]), Number(r[7])
      ]);
      var strokes = this.seg.push(r);
      if (this._startTs === null) {
        this._startTs = 0;
      }
      for (var s = 0; s < strokes.length; s++) {
        var st = strokes[s];
        // Raw segmenter peaks are counted from the start (what LiveSegmenter alone would fire);
        // counted swings follow the webapp: skip warmup, then apply the swing gate.
        this.segmenterPeaks++;
        if (st.tS <= this._startTs + this.gate.warmup_s) continue;
        if (Practice.gateOk(st, this.gate)) {
          this.countedSwings++;
          countedNow.push(st);
        }
      }
    }
    return countedNow;
  };

  StillTest.prototype.finish = function () {
    var pass = this.countedSwings === 0;
    var summary = {
      phase: this.phase,
      segmenter_peaks: this.segmenterPeaks,
      counted_swings: this.countedSwings
    };
    var lines = [
      "# test_type=still phase=" + this.phase + " duration_s=" + this.durationS + " segmenter_peaks=" + this.segmenterPeaks + " counted_swings=" + this.countedSwings + " pass=" + pass
    ];
    for (var i = 0; i < this._rows.length; i++) {
      var r = this._rows[i];
      lines.push(
        r[0] + "," + r[1] + "," +
        r[2].toFixed(5) + "," + r[3].toFixed(5) + "," + r[4].toFixed(5) + "," +
        r[5].toFixed(5) + "," + r[6].toFixed(5) + "," + r[7].toFixed(5)
      );
    }
    return { summary: summary, pass: pass, csv: lines.join("\n") + "\n" };
  };

  var api = {
    LatencyTest: LatencyTest,
    StabilityTest: StabilityTest,
    StillTest: StillTest,
    percentile: percentile
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.LatencyTest = LatencyTest;
    root.StabilityTest = StabilityTest;
    root.StillTest = StillTest;
    root.percentile = percentile;
    root.TestsModeMod = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
