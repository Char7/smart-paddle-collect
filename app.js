// UI wiring for SmartPaddle Collect app (no framework, offline-first).
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var TECH_LABELS = {
    topspin: "ท็อปสปิน",
    push: "ผลัก",
    block: "บล็อก",
    flick: "ฟลิก",
    attack: "ตีรุก",
    ref_flat: "วางราบ (หงายแดง)",
    ref_side: "ตะแคง (ขอบล่าง)",
    ref_vertical: "ตั้งตรง (ด้ามล่าง)"
  };
  var TECH_INFO = {
    topspin: {
      th: "ท็อปสปิน (loop) โฟร์แฮนด์",
      how: "ตีลูกให้หมุนไปข้างหน้า ลากไม้จากล่างขึ้นบนเฉียดผิวลูก ใช้แรงจากขา เอว และแขน",
      links: [
        ["PingSkills — Advanced Forehand Topspin (Loop)", "https://www.youtube.com/watch?v=Jpqo4s6M4GQ"],
        ["Dublin Table Tennis Club — How to Forehand TOPSPIN / LOOP", "https://www.youtube.com/watch?v=M4q_pRQI6Sk"]
      ]
    },
    push: {
      th: "ผลัก (push) โฟร์แฮนด์",
      how: "รับลูกหมุนถอยหลัง ผลักไม้ไปข้างหน้าและลงเล็กน้อยให้ลูกลอยต่ำข้ามตาข่าย ไม่เหวี่ยงแรง",
      links: [
        ["PingSkills — Forehand Push", "https://www.youtube.com/watch?v=x6wQmAoTA_o"]
      ]
    },
    block: {
      th: "บล็อก (block) โฟร์แฮนด์",
      how: "ตั้งหน้าไม้ให้ลูกท็อปสปินเด้งกลับ เคลื่อนไม้สั้นๆ ไม่เหวี่ยงแขน",
      links: [
        ["PingSkills — Forehand Block: How to Block Topspin", "https://www.youtube.com/watch?v=V021kGUUTsU"]
      ]
    },
    flick: {
      th: "ฟลิก (flick) โฟร์แฮนด์",
      how: "ใช้ข้อมือดีดไปข้างหน้ารับลูกสั้นเหนือตาข่าย ก้าวขาเข้าหาลูก",
      links: [
        ["PingSkills — Forehand Flick: Attack Short Balls", "https://www.youtube.com/watch?v=mC0H6OLL_4M"]
      ]
    },
    attack: {
      th: "ตีรุก (attack) โฟร์แฮนด์",
      how: "ตีลูกให้เร็วและตรง แบบสแมชหรือไดรฟ์",
      links: [
        ["PingSkills — Forehand Smash: Position and Contact", "https://www.youtube.com/watch?v=T8dHrFpZ8LA"],
        ["PingSkills — Forehand Counterhit Lesson (ไดรฟ์)", "https://www.youtube.com/watch?v=vnaY6ltLY-g"]
      ]
    }
  };
  var REF_INFO = {
    ref_flat: {
      title: "วางราบ ยางแดงหงายขึ้น",
      axis: 2,
      sign: 1,
      expect: "คาดว่า az ~ +1 g (ax, ay ~ 0)",
      steps: [
        "วางไม้ราบบนโต๊ะ ให้หน้ายางสีแดงหงายขึ้นฟ้า ด้ามชี้ไปทางไหนก็ได้ (แนวนอน)",
        "วางให้นิ่ง ไม่ต้องจับ (หรือแตะเบาๆ)",
        "ดูค่าสดด้านล่างให้ขึ้นสีเขียว แล้วกด \"เริ่มบันทึก\" ค้างไว้อย่างน้อย 5-10 วินาที"
      ]
    },
    ref_vertical: {
      title: "ตั้งไม้ ด้ามอยู่ล่าง",
      axis: 0,
      sign: -1,
      expect: "คาดว่า ax ~ -1 g (ay, az ~ 0)",
      steps: [
        "ตั้งไม้ให้ตรง ด้ามอยู่ล่าง ใบไม้อยู่บน (เหมือนชูไม้ขึ้น) ปลายท่อ/USB-C ชี้ลงพื้น",
        "หมุนไม้ให้หน้ายางสีแดงหันเข้าหาตัวคุณ และตั้งฉากกับพื้น ไม่เงยหน้าไม้ขึ้นหรือก้มลง",
        "ประคองด้ามโดยไม่บีบแรง หรือพิงใบไม้กับกำแพง/ขอบโต๊ะให้นิ่ง แล้วกดบันทึกอย่างน้อย 5-10 วินาที"
      ]
    },
    ref_side: {
      title: "ตะแคงไม้ ขอบไม้อยู่ล่าง",
      axis: 1,
      sign: 0,
      expect: "คาดว่า |ay| ~ 1 g (ax, az ~ 0) จะเป็น + หรือ - ก็ได้",
      steps: [
        "เริ่มจากท่าวางราบ (ยางแดงหงาย) โดยด้ามอยู่แนวนอน",
        "หมุนไม้รอบแนวด้าม 90 องศา ให้ขอบไม้ด้านใดด้านหนึ่งอยู่ล่าง หน้ายางแดงตั้งตรงหันไปข้างๆ",
        "ใช้กำแพง กล่อง หรือหนังสือพิงให้ไม้ตั้งนิ่ง แล้วกดบันทึกอย่างน้อย 5-10 วินาที"
      ]
    }
  };
  function refSvg(key) {
    var body = {
      ref_flat: "<line x1='20' y1='118' x2='280' y2='118' stroke='#8a9ba3' stroke-width='3'/>" +
        "<rect x='60' y='104' width='120' height='10' fill='#d32f2f'/><rect x='60' y='114' width='120' height='4' fill='#c9a36b'/>" +
        "<rect x='180' y='106' width='62' height='10' fill='#b5835a'/><rect x='222' y='105' width='20' height='12' fill='#263238'/><rect x='238' y='108' width='6' height='6' fill='#4fc3f7'/>" +
        "<line x1='120' y1='98' x2='120' y2='46' stroke='#1b6b3a' stroke-width='3'/><polygon points='120,40 113,54 127,54' fill='#1b6b3a'/>" +
        "<text x='128' y='52' font-size='12' fill='#1b6b3a'>Z+ (ออกจากหน้ายางแดง)</text>" +
        "<text x='20' y='20' font-size='12' fill='#17262e'>มองจากด้านข้าง · ยางแดงหงายขึ้น</text>" +
        "<text x='20' y='138' font-size='11' fill='#566872'>บอร์ดอยู่ปลายด้าม (สี่เหลี่ยมเข้ม) USB-C ชี้ไปทางท้ายด้าม</text>",
      ref_vertical: "<circle cx='110' cy='68' r='28' fill='#d32f2f' stroke='#7a1313' stroke-width='2'/>" +
        "<rect x='102' y='96' width='16' height='28' fill='#b5835a'/><rect x='100' y='122' width='20' height='24' fill='#263238'/><rect x='104' y='144' width='12' height='5' fill='#4fc3f7'/>" +
        "<line x1='170' y1='78' x2='170' y2='136' stroke='#b3261e' stroke-width='3'/><polygon points='170,144 163,130 177,130' fill='#b3261e'/>" +
        "<text x='180' y='108' font-size='12' fill='#b3261e'>X+ ชี้ลง</text><text x='180' y='122' font-size='12' fill='#b3261e'>(ax ~ -1 g)</text>" +
        "<text x='14' y='16' font-size='12' fill='#17262e'>มองจากด้านหน้า · หน้ายางแดงหันเข้าหาคุณ</text>" +
        "<text x='14' y='30' font-size='11' fill='#566872'>ด้ามอยู่ล่าง ใบไม้ตั้งตรง ไม่เงย/ก้ม</text>",
      ref_side: "<line x1='20' y1='132' x2='300' y2='132' stroke='#8a9ba3' stroke-width='3'/>" +
        "<rect x='102' y='48' width='14' height='82' rx='3' fill='#c9a36b'/><rect x='116' y='48' width='5' height='82' rx='2' fill='#d32f2f'/>" +
        "<line x1='164' y1='102' x2='164' y2='56' stroke='#0b5d8f' stroke-width='3'/><polygon points='164,50 157,64 171,64' fill='#0b5d8f'/>" +
        "<line x1='164' y1='102' x2='164' y2='128' stroke='#0b5d8f' stroke-width='3'/><polygon points='164,134 157,120 171,120' fill='#0b5d8f'/>" +
        "<text x='176' y='92' font-size='12' fill='#0b5d8f'>แกน Y ขนานแรงโน้มถ่วง</text><text x='176' y='107' font-size='12' fill='#0b5d8f'>(|ay| ~ 1 g)</text>" +
        "<text x='14' y='16' font-size='12' fill='#17262e'>มองตามแนวด้าม จากท้ายด้ามไปหาใบไม้</text>" +
        "<text x='14' y='30' font-size='11' fill='#566872'>ไม้ตะแคงตั้งบนขอบ แถบแดงคือหน้ายาง</text>"
    }[key];
    return "<svg class='ref-svg' viewBox='0 0 320 160' role='img' aria-label='" + key + "'>" + body + "</svg>";
  }

  function lsGet(k) { try { return localStorage.getItem(k) || ""; } catch (_) { return ""; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* ignore */ } }

  // Keep the screen on while recording / testing (BLE callbacks may pause when the phone locks).
  var wakeLock = null;
  async function acquireWakeLock() {
    try {
      if (!wakeLock && typeof navigator !== "undefined" && navigator.wakeLock) {
        wakeLock = await navigator.wakeLock.request("screen");
        wakeLock.addEventListener("release", function () { wakeLock = null; });
      }
    } catch (_) { wakeLock = null; }
  }
  function releaseWakeLock() {
    if (state.recorder || state.activeTest) return;
    try { if (wakeLock) wakeLock.release(); } catch (_) { /* ignore */ }
    wakeLock = null;
  }

  function shortUa() {
    var ua = (typeof navigator !== "undefined" && navigator.userAgent) || "";
    if (/iPad|iPhone|iPod/i.test(ua)) return "iOS";
    if (/Android/i.test(ua)) return "Android";
    return "Desktop";
  }

  var state = {
    connected: false,
    ble: new PaddleBLE(),
    model: null,
    rules: null,
    player: "",
    ageGroup: "child",
    selectedTech: "topspin",
    recorder: null,
    recStartMs: 0,
    recTimer: null,
    lastResult: null,
    activeTest: null, // { kind: "latency"|"stability"|"still", inst, timer, endMs, lastOut }
    lastLatOut: null,
    lastStabOut: null,
    lastStillOut: null,
    rateHz: 0,
    lastRowMs: 0,
    lastTimeUs: null,
    battPct: null,
    prevBleLost: 0,
    recentRows: [],
    summaryCounts: {},
    queue: null,
    api: null
  };

  function buildApi() {
    state.api = new Api({ url: lsGet("collect.url"), token: lsGet("collect.token") });
    if (state.queue) state.queue.api = state.api;
  }

  function showScreen(id) {
    var screens = ["scrHome", "scrRecord", "scrQueue", "scrTests", "scrSettings"];
    for (var i = 0; i < screens.length; i++) {
      $(screens[i]).hidden = (screens[i] !== id);
    }
    var tabs = document.querySelectorAll(".tab");
    for (i = 0; i < tabs.length; i++) {
      tabs[i].setAttribute("aria-selected", tabs[i].getAttribute("data-scr") === id ? "true" : "false");
    }
    window.scrollTo(0, 0);
  }

  function updateConnBar() {
    var el = $("connStatus");
    if (state.connected) {
      el.textContent = "เชื่อมต่อไม้แล้ว";
      el.setAttribute("data-state", "on");
      $("btnConnect").textContent = "ตัดการเชื่อมต่อ";
    } else {
      el.textContent = "ยังไม่เชื่อมไม้";
      el.setAttribute("data-state", "off");
      $("btnConnect").textContent = "เชื่อมไม้";
    }
    var battTxt = state.battPct !== null ? state.battPct + "%" : "-";
    $("connStats").textContent =
      "อัตรา " + Math.round(state.rateHz) + " Hz · แบต " + battTxt + " · หาย " + state.ble.counter.lost;
  }

  function validateAndSetPlayer() {
    var r = validatePlayer($("playerInput").value);
    if (!r.ok) {
      $("playerErr").textContent = r.error;
      $("playerErr").hidden = false;
      return false;
    }
    $("playerErr").hidden = true;
    state.player = r.value;
    $("recPlayerLabel").textContent = state.player;
    $("testPlayerLabel").textContent = state.player;
    return true;
  }

  function renderChips() {
    var tBox = $("techChips");
    tBox.innerHTML = "";
    TECHNIQUES.forEach(function (t) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = TECH_LABELS[t] || t;
      b.setAttribute("aria-pressed", state.selectedTech === t ? "true" : "false");
      b.addEventListener("click", function () { selectTech(t); });
      tBox.appendChild(b);
    });
    var rBox = $("refChips");
    rBox.innerHTML = "";
    REFS.forEach(function (rf) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = TECH_LABELS[rf] || rf;
      b.setAttribute("aria-pressed", state.selectedTech === rf ? "true" : "false");
      b.addEventListener("click", function () { selectTech(rf); });
      rBox.appendChild(b);
    });
  }

  function renderGuides(t) {
    var tg = $("techGuide");
    var rg = $("refGuide");
    var ti = TECH_INFO[t];
    if (ti) {
      tg.hidden = false;
      tg.innerHTML = "";
      var title = document.createElement("strong");
      title.textContent = ti.th + " — ";
      var how = document.createElement("span");
      how.textContent = ti.how;
      tg.appendChild(title);
      tg.appendChild(how);
      var linksDiv = document.createElement("div");
      linksDiv.className = "guide-links";
      ti.links.forEach(function (pair) {
        var a = document.createElement("a");
        a.href = pair[1];
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = "YouTube: " + pair[0];
        linksDiv.appendChild(a);
      });
      tg.appendChild(linksDiv);
      var note = document.createElement("div");
      note.className = "small";
      note.textContent = "ให้ตีโฟร์แฮนด์ทุกท่าและตีท่าเดียวทั้งไฟล์ (เปิดวิดีโอต้องต่ออินเทอร์เน็ต)";
      tg.appendChild(note);
    } else {
      tg.hidden = true;
    }

    var ri = REF_INFO[t];
    if (ri) {
      rg.hidden = false;
      rg.innerHTML = "";
      var h = document.createElement("strong");
      h.textContent = t + " · " + ri.title;
      rg.appendChild(h);
      var svgWrap = document.createElement("div");
      svgWrap.innerHTML = refSvg(t);
      rg.appendChild(svgWrap.firstChild);
      var ol = document.createElement("ol");
      ol.className = "guide-steps";
      ri.steps.forEach(function (st) {
        var li = document.createElement("li");
        li.textContent = st;
        ol.appendChild(li);
      });
      rg.appendChild(ol);
      var expDiv = document.createElement("div");
      expDiv.className = "small";
      expDiv.textContent = ri.expect;
      rg.appendChild(expDiv);
      var gDiv = document.createElement("div");
      gDiv.id = "refGauge";
      gDiv.className = "gauge";
      gDiv.textContent = "รอข้อมูลสดจากไม้...";
      rg.appendChild(gDiv);
      updateRefGauge();
    } else {
      rg.hidden = true;
    }
  }

  function updateRefGauge() {
    var r = REF_INFO[state.selectedTech];
    var el = $("refGauge");
    if (!r || !el) return;
    if (state.recentRows.length < 20) {
      el.className = "gauge";
      el.textContent = state.connected ? "กำลังอ่านค่าเริ่มต้น..." : "เชื่อมไม้เพื่อดูค่าสด (ax, ay, az)";
      return;
    }
    var seg = state.recentRows.slice(-30);
    var m = [0, 0, 0], gmax = 0;
    for (var i = 0; i < seg.length; i++) {
      var row = seg[i];
      m[0] += row[2]; m[1] += row[3]; m[2] += row[4];
      var gn = Math.sqrt(row[5] * row[5] + row[6] * row[6] + row[7] * row[7]);
      if (gn > gmax) gmax = gn;
    }
    m[0] /= seg.length; m[1] /= seg.length; m[2] /= seg.length;
    var okAxis = r.sign !== 0 ? Math.abs(m[r.axis] - r.sign) < 0.15 : Math.abs(Math.abs(m[r.axis]) - 1) < 0.15;
    var othersMax = 0;
    for (var c = 0; c < 3; c++) {
      if (c !== r.axis && Math.abs(m[c]) > othersMax) othersMax = Math.abs(m[c]);
    }
    var ready = okAxis && othersMax < 0.2 && gmax < 5;
    el.className = "gauge " + (ready ? "ready" : "far");
    el.textContent = "ค่าสด: ax " + m[0].toFixed(2) + " · ay " + m[1].toFixed(2) + " · az " + m[2].toFixed(2) +
      " g · ขยับ " + gmax.toFixed(1) + " dps — " +
      (ready ? "ท่านี้ได้แล้ว นิ่งไว้แล้วกดเริ่มบันทึก" : "ปรับท่าให้ค่าใกล้เป้าหมายและถือให้นิ่ง");
  }

  function selectTech(t) {
    if (state.recorder) return;
    state.selectedTech = t;
    renderChips();
    renderGuides(t);
  }

  async function renderQueueAndProgress() {
    var items = await state.queue.list();
    var sent = state.queue.getSent();
    var qTab = document.querySelector('.tab[data-scr="scrQueue"]');
    if (qTab) qTab.textContent = "คิวส่ง (" + items.length + ")";

    $("queueStatus").textContent = items.length
      ? "มี " + items.length + " รายการรอส่งอยู่ในเครื่อง (จะลบออกเมื่อเซิร์ฟเวอร์ตอบรับเท่านั้น)"
      : "ไม่มีไฟล์ค้างส่ง";

    var qBox = $("queueList");
    qBox.innerHTML = "";
    items.forEach(function (it) {
      var div = document.createElement("div");
      div.className = "queue-item";
      var label = it.kind + " · " + ((it.meta && it.meta.technique) || (it.meta && it.meta.test_type) || "-") +
        (it.meta && it.meta.player ? " (" + it.meta.player + ")" : "");
      div.innerHTML = "<strong></strong><div class='small'></div>";
      div.querySelector("strong").textContent = label;
      div.querySelector(".small").textContent =
        "สถานะ: " + (it.status === "failed" ? "ส่งไม่สำเร็จ" : "รอส่ง") +
        " · ลองแล้ว " + (it.tries || 0) + " ครั้ง" +
        (it.last_error ? " · " + it.last_error : "");
      qBox.appendChild(div);
    });

    var sBox = $("sentList");
    sBox.innerHTML = "";
    if (!sent.length) {
      sBox.innerHTML = "<p class='small'>ยังไม่มีประวัติการส่งในเครื่อง</p>";
    } else {
      sent.slice().reverse().forEach(function (s) {
        var div = document.createElement("div");
        div.className = "small";
        div.textContent = (s.file || s.kind) + (s.duplicate ? " (รับซ้ำอย่างปลอดภัย)" : "") + " — " + s.time.slice(11, 19);
        sBox.appendChild(div);
      });
    }

    // Progress table: merge server counts + pending queue items of kind "file"
    var merged = JSON.parse(JSON.stringify(state.summaryCounts || {}));
    var pendingCounts = {};
    items.forEach(function (it) {
      if (it.kind !== "file" || !it.meta || !it.meta.player || !it.meta.technique) return;
      var p = it.meta.player, t = it.meta.technique;
      if (!pendingCounts[p]) pendingCounts[p] = {};
      pendingCounts[p][t] = (pendingCounts[p][t] || 0) + 1;
    });

    var players = new Set(["p1", "p2", "p3", "p4"]);
    if (state.player) players.add(state.player);
    Object.keys(merged).forEach(function (p) { players.add(p); });
    Object.keys(pendingCounts).forEach(function (p) { players.add(p); });

    var tbody = $("progressBody");
    tbody.innerHTML = "";
    Array.from(players).sort().forEach(function (p) {
      var tr = document.createElement("tr");
      var tdP = document.createElement("td");
      tdP.textContent = p;
      tr.appendChild(tdP);
      TECHNIQUES.forEach(function (t) {
        var srv = (merged[p] && merged[p][t]) || 0;
        var pend = (pendingCounts[p] && pendingCounts[p][t]) || 0;
        var td = document.createElement("td");
        td.textContent = pend ? (srv + "+" + pend + " / " + TARGET_FILES) : (srv + " / " + TARGET_FILES);
        if (srv >= TARGET_FILES) td.className = "cell-done";
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
  }

  async function refreshSummaryFromServer() {
    if (!state.api.url || !state.api.token) {
      $("summaryNote").textContent = "ยังไม่ได้ตั้งค่า URL/โทเคน — แสดงเฉพาะไฟล์รอส่งในเครื่อง";
      await renderQueueAndProgress();
      return;
    }
    $("summaryNote").textContent = "กำลังดึงข้อมูลจาก Sheet...";
    var res = await state.api.summary();
    if (res && res.ok) {
      state.summaryCounts = res.counts || {};
      lsSet("collect.summaryCache", JSON.stringify(state.summaryCounts));
      $("summaryNote").textContent = "อัปเดตจาก Sheet แล้ว (รวมกับไฟล์รอส่งในเครื่อง)";
    } else {
      $("summaryNote").textContent = "ดึงจาก Sheet ไม่ได้ (" + ((res && res.error) || "ออฟไลน์") + ") — แสดงข้อมูลล่าสุดที่มี";
    }
    await renderQueueAndProgress();
  }

  async function flushQueue(opts) {
    if (!state.api.url || !state.api.token) {
      await renderQueueAndProgress();
      return;
    }
    var r = await state.queue.flush(opts);
    await renderQueueAndProgress();
    if (r.sent > 0) await refreshSummaryFromServer();
  }

  // ---------- BLE handling ----------
  async function toggleConnect() {
    if (!PaddleBLE.isSupported()) {
      $("bleWarn").textContent = "เบราว์เซอร์นี้ไม่รองรับ Web Bluetooth กรุณาใช้ Chrome บน Android หรือแอป Bluefy บน iPhone/iPad";
      $("bleWarn").hidden = false;
      return;
    }
    if (state.connected) {
      state.ble.disconnect();
      return;
    }
    $("connStatus").textContent = "กำลังเชื่อมไม้...";
    $("connStatus").setAttribute("data-state", "busy");
    try {
      state.prevBleLost = 0;
      await state.ble.connect(onBleRows, onBleInfo, onBleDisconnect);
      state.connected = true;
      updateConnBar();
    } catch (err) {
      state.connected = false;
      updateConnBar();
      $("bleWarn").textContent = "เชื่อมต่อไม่สำเร็จ: " + (err && err.message ? err.message : String(err));
      $("bleWarn").hidden = false;
    }
  }

  function onBleInfo(text) {
    var parsed = parseInfoText(text);
    if (parsed.battPct !== undefined) state.battPct = parsed.battPct;
    if (state.activeTest && state.activeTest.kind === "stability") {
      state.activeTest.inst.onInfo(text);
    }
    updateConnBar();
  }

  function onBleDisconnect() {
    // ble.js adds a listener per connect() on the same BluetoothDevice; ignore repeats of one drop.
    if (!state.connected) return;
    state.connected = false;
    state.rateHz = 0;
    if (state.recorder) state.recorder.markDisconnect();
    if (state.activeTest && state.activeTest.kind === "stability") {
      state.activeTest.inst.markDisconnect();
    }
    updateConnBar();
  }

  function onBleRows(rows) {
    var nowMs = Date.now();
    if (rows.length >= 1) {
      var lastT = rows[rows.length - 1][0];
      if (state.lastTimeUs !== null && lastT > state.lastTimeUs) {
        var dtS = (lastT - state.lastTimeUs) * 1e-6;
        if (dtS > 0 && dtS < 0.5) {
          var instRate = rows.length / dtS;
          state.rateHz = state.rateHz ? (0.9 * state.rateHz + 0.1 * instRate) : instRate;
        }
      }
      state.lastTimeUs = lastT;
    }

    var lostDelta = Math.max(0, state.ble.counter.lost - state.prevBleLost);
    state.prevBleLost = state.ble.counter.lost;

    for (var ri = 0; ri < rows.length; ri++) state.recentRows.push(rows[ri]);
    if (state.recentRows.length > 40) state.recentRows = state.recentRows.slice(-40);
    updateRefGauge();

    if (state.recorder) {
      if (lostDelta > 0) state.recorder.addLost(lostDelta);
      state.recorder.pushRows(rows, nowMs);
      $("recRows").textContent = String(state.recorder.rows.length);
      $("recLost").textContent = String(state.recorder.lostPackets);
    }

    if (state.activeTest) {
      var at = state.activeTest;
      if (at.kind === "latency") {
        var events = at.inst.feed(rows, performance.now());
        if (events.length) {
          var lastEv = events[events.length - 1];
          $("latCount").textContent = String(at.inst._swings.length + at.inst._pending.length);
          $("latLastLabel").textContent = TECH_LABELS[lastEv.label] || lastEv.label;
          requestAnimationFrame(function () { requestAnimationFrame(function () {
            at.inst.markDisplayed();
            var sw = at.inst._swings;
            if (sw.length) {
              $("latCount").textContent = String(sw.length);
              $("latLastMs").textContent = Math.round(sw[sw.length - 1].peak_to_display_ms) + " ms";
            }
          }); });
        }
      } else if (at.kind === "stability") {
        if (state.ble.counter.last !== null) {
          at.inst.addPacket(state.ble.counter.last);
        }
        at.inst.feed(rows, nowMs);
      } else if (at.kind === "still") {
        at.inst.feed(rows, nowMs);
      }
    }

    updateConnBar();
  }

  // ---------- Recording ----------
  function startRec() {
    if (!validateAndSetPlayer()) {
      showScreen("scrHome");
      return;
    }
    if (!state.connected) {
      $("recResultPanel").hidden = false;
      $("recResultMsg").className = "notice notice-bad";
      $("recResultMsg").textContent = "กรุณาเชื่อมไม้ทางบลูทูธก่อนเริ่มบันทึก";
      return;
    }
    if (state.lastResult && state.lastResult.ok) {
      $("recResultPanel").hidden = false;
      $("recResultMsg").className = "notice notice-warn";
      $("recResultMsg").textContent = "ยังมีไฟล์ที่ผ่านเกณฑ์รอการยืนยัน กด \"ยืนยันและเข้าคิวส่ง\" หรือ \"ทิ้งและบันทึกใหม่\" ก่อน";
      return;
    }
    state.lastResult = null;
    $("recResultPanel").hidden = true;
    acquireWakeLock();
    state.recorder = new Recorder({
      technique: state.selectedTech,
      player: state.player,
      ageGroup: state.ageGroup,
      ua: shortUa()
    });
    state.recStartMs = Date.now();
    $("recState").textContent = "กำลังบันทึก...";
    $("recRows").textContent = "0";
    $("recLost").textContent = "0";
    $("btnRecStart").disabled = true;
    $("btnRecStop").disabled = false;
    state.recTimer = setInterval(function () {
      $("recSec").textContent = ((Date.now() - state.recStartMs) / 1000).toFixed(1) + " วินาที";
    }, 100);
  }

  async function stopRec() {
    if (!state.recorder) return;
    clearInterval(state.recTimer);
    state.recTimer = null;
    var res = state.recorder.stop();
    state.recorder = null;
    state.lastResult = res;
    releaseWakeLock();
    // A good result must be confirmed or discarded before the next recording (no silent loss).
    $("btnRecStart").disabled = !!res.ok;
    $("btnRecStop").disabled = true;
    $("recState").textContent = res.ok ? "ตรวจแล้ว" : "ไม่ผ่านเกณฑ์";
    $("recResultPanel").hidden = false;

    var m = res.meta;
    $("recMetaGrid").innerHTML =
      "<div class='stat-box'><div class='k'>แถว</div><div class='v'>" + m.rows + "</div></div>" +
      "<div class='stat-box'><div class='k'>ความถี่</div><div class='v'>" + m.rate_hz + " Hz</div></div>" +
      "<div class='stat-box'><div class='k'>สวิงที่ตัดได้</div><div class='v'>" + m.detected + "</div></div>" +
      "<div class='stat-box'><div class='k'>แพ็กเก็ตหาย</div><div class='v'>" + m.lost_packets + "</div></div>";

    if (!res.ok) {
      $("recResultMsg").className = "notice notice-bad";
      $("recResultMsg").textContent = res.message;
      $("recActualRow").hidden = true;
      $("recAcceptActions").hidden = true;
      $("recRejectActions").hidden = false;
      await state.queue.add({
        kind: "rejected",
        meta: {
          technique: m.technique,
          player: m.player,
          reason: res.reason,
          rows: m.rows,
          lost_packets: m.lost_packets,
          device: shortUa()
        }
      });
      await renderQueueAndProgress();
      return;
    }

    var isRef = m.technique.indexOf("ref_") === 0;
    var warn = (!isRef && m.detected !== TARGET_STROKES) || (isRef && m.ref_ok === false);
    $("recResultMsg").className = warn ? "notice notice-warn" : "notice notice-ok";
    $("recResultMsg").textContent = res.message;
    $("recActualRow").hidden = isRef;
    $("actualStrokesInput").value = String(TARGET_STROKES);
    $("btnQueueAdd").disabled = false;
    $("recAcceptActions").hidden = false;
    $("recRejectActions").hidden = true;
  }

  async function acceptAndQueue() {
    if (!state.lastResult || !state.lastResult.ok) return;
    var res = state.lastResult;
    // Claim the result before any await so a double tap cannot queue it twice.
    state.lastResult = null;
    $("btnQueueAdd").disabled = true;
    var isRef = res.meta.technique.indexOf("ref_") === 0;
    var meta = Object.assign({}, res.meta, {
      device: shortUa(),
      app_version: "v1"
    });
    if (!isRef) {
      meta.actual_strokes = Math.max(0, parseInt($("actualStrokesInput").value || "6", 10) || 0);
    }
    await state.queue.add({
      kind: isRef ? "ref" : "file",
      meta: meta,
      csv: res.csv
    });
    $("recResultPanel").hidden = true;
    $("btnRecStart").disabled = false;
    $("recState").textContent = "เข้าคิวส่งแล้ว";
    await renderQueueAndProgress();
    if (typeof navigator !== "undefined" && navigator.onLine) {
      flushQueue();
    }
  }

  // ---------- Field Tests (Task 5) ----------
  function startLatencyTest() {
    if (!state.connected || !state.model || !state.rules || state.activeTest) return;
    if (!validateAndSetPlayer()) { showScreen("scrHome"); return; }
    acquireWakeLock();
    var inst = new LatencyTest({ model: state.model, rules: state.rules, now: function () { return performance.now(); } });
    state.activeTest = { kind: "latency", inst: inst };
    $("latCount").textContent = "0";
    $("latLastLabel").textContent = "-";
    $("latLastMs").textContent = "-";
    $("latSummary").hidden = true;
    $("btnLatStart").disabled = true;
    $("btnLatStop").disabled = false;
    $("btnLatUpload").disabled = true;
  }

  function stopLatencyTest() {
    if (!state.activeTest || state.activeTest.kind !== "latency") return;
    var out = state.activeTest.inst.finish();
    state.activeTest = null;
    releaseWakeLock();
    state.lastLatOut = out;
    $("btnLatStart").disabled = false;
    $("btnLatStop").disabled = true;
    $("btnLatUpload").disabled = false;
    var s = out.summary;
    $("latSummary").hidden = false;
    $("latSummary").className = out.pass ? "notice notice-ok" : "notice notice-warn";
    $("latSummary").textContent =
      "ผล: " + s.n + " สวิง · median " + s.median_ms + " ms · p95 " + s.p95_ms + " ms · max " + s.max_ms +
      " ms (ทายโมเดล p95: " + s.predict_p95_ms + " ms) — " + (out.pass ? "ผ่านเกณฑ์" : "ไม่ผ่านเกณฑ์");
  }

  function startStabilityTest() {
    if (!state.connected || state.activeTest) return;
    if (!validateAndSetPlayer()) { showScreen("scrHome"); return; }
    acquireWakeLock();
    var dur = Math.max(10, parseInt($("stabDurationInput").value || "300", 10) || 300);
    var inst = new StabilityTest({ durationS: dur });
    var t0 = Date.now();
    var timer = setInterval(function () {
      var el = Math.floor((Date.now() - t0) / 1000);
      $("stabElapsed").textContent = el + " / " + dur + " วินาที";
      if (el >= dur) stopStabilityTest();
    }, 250);
    state.activeTest = { kind: "stability", inst: inst, timer: timer };
    $("stabSummary").hidden = true;
    $("btnStabStart").disabled = true;
    $("btnStabStop").disabled = false;
    $("btnStabUpload").disabled = true;
  }

  function stopStabilityTest() {
    if (!state.activeTest || state.activeTest.kind !== "stability") return;
    clearInterval(state.activeTest.timer);
    var out = state.activeTest.inst.finish();
    state.activeTest = null;
    releaseWakeLock();
    state.lastStabOut = out;
    $("btnStabStart").disabled = false;
    $("btnStabStop").disabled = true;
    $("btnStabUpload").disabled = false;
    var s = out.summary;
    $("stabSummary").hidden = false;
    $("stabSummary").className = out.pass ? "notice notice-ok" : "notice notice-warn";
    $("stabSummary").textContent =
      "ผล: ได้รับ " + s.received + " หาย " + s.lost + " (" + s.lost_pct + "%) · เฉลี่ย " + s.mean_rate_hz +
      " Hz · ต่ำสุดต่อ 10 วิ " + s.min_rate_hz_10s + " Hz · หลุด " + s.disconnects + " · รีเซ็ต " + s.resets +
      " — " + (out.pass ? "ผ่านเกณฑ์" : "ไม่ผ่านเกณฑ์");
  }

  function startStillTest() {
    if (!state.connected || !state.rules || state.activeTest) return;
    if (!validateAndSetPlayer()) { showScreen("scrHome"); return; }
    acquireWakeLock();
    var phase = $("stillPhaseSelect").value;
    var dur = 30;
    var inst = new StillTest({ phase: phase, durationS: dur, rules: state.rules });
    var t0 = Date.now();
    var timer = setInterval(function () {
      var el = Math.floor((Date.now() - t0) / 1000);
      $("stillElapsed").textContent = el + " / 30 วินาที";
      if (el >= dur) stopStillTest();
    }, 250);
    state.activeTest = { kind: "still", inst: inst, timer: timer };
    $("stillSummary").hidden = true;
    $("btnStillStart").disabled = true;
    $("btnStillStop").disabled = false;
    $("btnStillUpload").disabled = true;
  }

  function stopStillTest() {
    if (!state.activeTest || state.activeTest.kind !== "still") return;
    clearInterval(state.activeTest.timer);
    var out = state.activeTest.inst.finish();
    state.activeTest = null;
    releaseWakeLock();
    state.lastStillOut = out;
    $("btnStillStart").disabled = false;
    $("btnStillStop").disabled = true;
    $("btnStillUpload").disabled = false;
    var s = out.summary;
    $("stillSummary").hidden = false;
    $("stillSummary").className = out.pass ? "notice notice-ok" : "notice notice-warn";
    $("stillSummary").textContent =
      "ผล (" + s.phase + "): ตรวจจับก่อนผ่านด่าน " + s.segmenter_peaks + " จุด · นับเป็นสวิง " + s.counted_swings +
      " ครั้ง — " + (out.pass ? "ผ่านเกณฑ์ (0 ครั้ง)" : "ไม่ผ่านเกณฑ์");
  }

  async function uploadTestResult(type, out, btnEl) {
    if (!out || btnEl.disabled) return;
    btnEl.disabled = true; // before the await: a double tap must not queue the result twice
    await state.queue.add({
      kind: "test",
      meta: {
        test_type: type,
        player: state.player,
        device: shortUa(),
        model_version: (state.model && state.model.version) || "unknown",
        summary_json: JSON.stringify(out.summary),
        pass: out.pass
      },
      csv: out.csv
    });
    await renderQueueAndProgress();
    if (typeof navigator !== "undefined" && navigator.onLine) flushQueue();
  }

  // ---------- Init ----------
  async function init() {
    var store = typeof indexedDB !== "undefined" ? new IdbStore() : new MemoryStore();
    // Ask the browser not to evict the offline queue (IndexedDB) under storage pressure.
    try {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    } catch (_) { /* ignore */ }
    state.queue = new Queue({ store: store, api: new Api({}) });
    $("cfgUrl").value = lsGet("collect.url");
    $("cfgToken").value = lsGet("collect.token");
    try {
      var cachedSum = lsGet("collect.summaryCache");
      if (cachedSum) state.summaryCounts = JSON.parse(cachedSum);
    } catch (_) { /* ignore */ }
    buildApi();

    if (!PaddleBLE.isSupported()) {
      $("bleWarn").textContent = "หมายเหตุ: เบราว์เซอร์นี้ไม่รองรับ Web Bluetooth (ใช้ Chrome บน Android หรือ Bluefy บน iPhone/iPad เพื่อเชื่อมไม้)";
      $("bleWarn").hidden = false;
    }

    var tabs = document.querySelectorAll(".tab");
    for (var i = 0; i < tabs.length; i++) {
      (function (tab) {
        tab.addEventListener("click", function () { showScreen(tab.getAttribute("data-scr")); });
      })(tabs[i]);
    }

    $("btnConnect").addEventListener("click", toggleConnect);
    $("playerInput").addEventListener("input", function () { validateAndSetPlayer(); renderQueueAndProgress(); });
    $("ageGroup").addEventListener("change", function () { state.ageGroup = $("ageGroup").value; });
    $("btnRefreshSummary").addEventListener("click", refreshSummaryFromServer);

    $("btnRecStart").addEventListener("click", startRec);
    $("btnRecStop").addEventListener("click", stopRec);
    $("btnQueueAdd").addEventListener("click", acceptAndQueue);
    $("btnDiscardLocal").addEventListener("click", function () {
      state.lastResult = null;
      $("btnRecStart").disabled = false;
      $("recResultPanel").hidden = true;
      $("recState").textContent = "พร้อมบันทึก";
    });
    $("btnReRecord").addEventListener("click", function () {
      state.lastResult = null;
      $("recResultPanel").hidden = true;
      $("recState").textContent = "พร้อมบันทึก";
    });

    $("btnFlushNow").addEventListener("click", function () { flushQueue({ retryAuth: true }); });

    $("btnLatStart").addEventListener("click", startLatencyTest);
    $("btnLatStop").addEventListener("click", stopLatencyTest);
    $("btnLatUpload").addEventListener("click", function () { uploadTestResult("latency", state.lastLatOut, $("btnLatUpload")); });

    $("btnStabStart").addEventListener("click", startStabilityTest);
    $("btnStabStop").addEventListener("click", stopStabilityTest);
    $("btnStabUpload").addEventListener("click", function () { uploadTestResult("stability", state.lastStabOut, $("btnStabUpload")); });

    $("btnStillStart").addEventListener("click", startStillTest);
    $("btnStillStop").addEventListener("click", stopStillTest);
    $("btnStillUpload").addEventListener("click", function () { uploadTestResult("still", state.lastStillOut, $("btnStillUpload")); });

    $("btnSaveCfg").addEventListener("click", function () {
      lsSet("collect.url", $("cfgUrl").value.trim());
      lsSet("collect.token", $("cfgToken").value.trim());
      buildApi();
      $("cfgStatus").className = "notice notice-ok";
      $("cfgStatus").textContent = "บันทึกการตั้งค่าในเครื่องแล้ว";
      $("cfgStatus").hidden = false;
    });

    $("btnTestCfg").addEventListener("click", async function () {
      lsSet("collect.url", $("cfgUrl").value.trim());
      lsSet("collect.token", $("cfgToken").value.trim());
      buildApi();
      $("cfgStatus").className = "notice notice-info";
      $("cfgStatus").textContent = "กำลังทดสอบการเชื่อมต่อ...";
      $("cfgStatus").hidden = false;
      var res = await state.api.ping();
      if (res && res.ok) {
        $("cfgStatus").className = "notice notice-ok";
        $("cfgStatus").textContent = "เชื่อมต่อสำเร็จ (" + (res.version || "ok") + ")";
        refreshSummaryFromServer();
      } else {
        $("cfgStatus").className = "notice notice-bad";
        $("cfgStatus").textContent = "เชื่อมต่อไม่สำเร็จ: " + ((res && res.error) || "ไม่ทราบสาเหตุ");
      }
    });

    renderChips();
    renderGuides(state.selectedTech);
    updateConnBar();

    try {
      var resArr = await Promise.all([fetch("model.json"), fetch("coach_rules.json")]);
      state.model = await resArr[0].json();
      state.rules = await resArr[1].json();
      $("testModelLabel").textContent = state.model.version || "-";
      $("sysInfo").textContent = "โมเดล: " + (state.model.version || "-") + " · แอป: collect-app v1";
    } catch (err) {
      $("sysInfo").textContent = "โหลด model.json / coach_rules.json ไม่สำเร็จ";
    }

    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(function () { /* optional in preview */ });
    }
    window.addEventListener("online", function () { flushQueue(); });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible" && (state.recorder || state.activeTest)) acquireWakeLock();
    });

    await renderQueueAndProgress();
    if (typeof navigator !== "undefined" && navigator.onLine && state.api.url && state.api.token) {
      await flushQueue();
      await refreshSummaryFromServer();
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
