// Persistent upload queue (IndexedDB / MemoryStore) and Apps Script POST API client.
// Works in browser globals and Node (module.exports).
(function (root) {
  "use strict";

  function defaultUuid() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      var v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function errorToThai(code) {
    if (code === "unauthorized") return "โทเคนไม่ถูกต้อง กรุณาตรวจสอบในหน้าตั้งค่า";
    if (code === "timeout") return "หมดเวลาเชื่อมต่อ (เกิน 30 วินาที) — ไฟล์ยังอยู่ในคิว";
    if (code === "not_configured") return "ยังไม่ได้ตั้งค่า URL หรือโทเคนของ Apps Script";
    if (code === "bad_json" || code === "bad_action" || code === "bad_kind") return "คำขอไม่ถูกต้อง (" + code + ")";
    if (code === "missing_folder_id") return "ยังไม่ได้ตั้งค่า FOLDER_ID ใน Apps Script";
    return "ส่งไม่สำเร็จ (" + code + ") — ไฟล์ยังอยู่ในคิว";
  }

  function Api(opts) {
    opts = opts || {};
    this.url = String(opts.url || "").trim();
    this.token = String(opts.token || "").trim();
    this.fetchFn = opts.fetchFn || (typeof fetch !== "undefined" ? fetch.bind(globalThis) : null);
    this.timeoutMs = opts.timeoutMs || 30000;
  }

  Api.prototype._post = async function (payload) {
    if (!this.url || !this.token) {
      return { ok: false, error: "not_configured" };
    }
    if (!this.fetchFn) {
      return { ok: false, error: "no_fetch" };
    }
    var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = null;
    if (controller) {
      timer = setTimeout(function () { controller.abort(); }, this.timeoutMs);
    }
    try {
      var res = await this.fetchFn(this.url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
        signal: controller ? controller.signal : undefined
      });
      if (!res || !res.ok) {
        return { ok: false, error: "http_" + (res ? res.status : 0) };
      }
      var data = await res.json();
      return data || { ok: false, error: "empty_response" };
    } catch (err) {
      if (err && err.name === "AbortError") {
        return { ok: false, error: "timeout" };
      }
      return { ok: false, error: (err && err.message) ? err.message : "network_error" };
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  };

  Api.prototype.ping = function () {
    return this._post({ action: "ping", token: this.token });
  };

  Api.prototype.upload = function (item) {
    var payload = {
      action: "upload",
      token: this.token,
      upload_id: item.upload_id,
      kind: item.kind,
      meta: item.meta || {}
    };
    if (item.csv !== undefined && item.csv !== null) {
      payload.csv = item.csv;
    }
    return this._post(payload);
  };

  Api.prototype.summary = function () {
    return this._post({ action: "summary", token: this.token });
  };

  function MemoryStore() {
    this._map = new Map();
  }
  MemoryStore.prototype.getAll = async function () {
    return Array.from(this._map.values()).map(function (x) { return JSON.parse(JSON.stringify(x)); });
  };
  MemoryStore.prototype.put = async function (item) {
    this._map.set(item.upload_id, JSON.parse(JSON.stringify(item)));
  };
  MemoryStore.prototype.delete = async function (id) {
    this._map.delete(id);
  };

  function IdbStore(dbName, storeName) {
    this.dbName = dbName || "smart-paddle-collect";
    this.storeName = storeName || "queue";
  }
  IdbStore.prototype._open = function () {
    var self = this;
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(self.dbName, 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(self.storeName)) {
          db.createObjectStore(self.storeName, { keyPath: "upload_id" });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  };
  IdbStore.prototype.getAll = async function () {
    var db = await this._open();
    var storeName = this.storeName;
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, "readonly");
      var req = tx.objectStore(storeName).getAll();
      req.onsuccess = function () { db.close(); resolve(req.result || []); };
      req.onerror = function () { db.close(); reject(req.error); };
    });
  };
  IdbStore.prototype.put = async function (item) {
    var db = await this._open();
    var storeName = this.storeName;
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).put(item);
      tx.oncomplete = function () { db.close(); resolve(); };
      tx.onerror = function () { db.close(); reject(tx.error); };
    });
  };
  IdbStore.prototype.delete = async function (id) {
    var db = await this._open();
    var storeName = this.storeName;
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).delete(id);
      tx.oncomplete = function () { db.close(); resolve(); };
      tx.onerror = function () { db.close(); reject(tx.error); };
    });
  };

  function loadPersistedSent() {
    try {
      if (typeof localStorage !== "undefined") {
        var raw = localStorage.getItem("collect.sentLog");
        if (raw) {
          var parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed.slice(-50);
        }
      }
    } catch (_) { /* ignore */ }
    return [];
  }

  function savePersistedSent(arr) {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem("collect.sentLog", JSON.stringify(arr.slice(-50)));
      }
    } catch (_) { /* ignore */ }
  }

  function Queue(opts) {
    opts = opts || {};
    this.store = opts.store || new MemoryStore();
    this.api = opts.api;
    this.uuid = opts.uuid || defaultUuid;
    this._sentLog = loadPersistedSent();
    this._flushing = null;
  }

  Queue.prototype.add = async function (entry) {
    var item = {
      upload_id: this.uuid(),
      kind: entry.kind,
      meta: entry.meta || {},
      csv: entry.csv,
      status: "pending",
      tries: 0,
      last_error: "",
      created_at: new Date().toISOString()
    };
    await this.store.put(item);
    return item;
  };

  Queue.prototype.list = async function () {
    return await this.store.getAll();
  };

  Queue.prototype.getSent = function () {
    return this._sentLog.slice();
  };

  Queue.prototype.flush = async function (opts) {
    var retryAuthReq = Boolean(opts && opts.retryAuth);
    if (this._flushing) {
      // A manual "retry with new token" must not be swallowed by an automatic flush already running.
      if (!retryAuthReq) return this._flushing;
      try { await this._flushing; } catch (e) { /* ignore, run our own pass */ }
      if (this._flushing) return this.flush(opts);
    }
    var self = this;
    this._flushing = (async function () {
      var items = (await self.store.getAll()).slice();
      // Oldest first, so files reach the Sheet in the order they were recorded.
      items.sort(function (a, b) {
        var ca = String(a.created_at || ""), cb = String(b.created_at || "");
        return ca < cb ? -1 : (ca > cb ? 1 : 0);
      });
      var sent = 0;
      var failed = 0;
      var retryAuth = Boolean(opts && opts.retryAuth);
      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        if (item.authFailed && item.authFailedToken === self.api.token && !retryAuth) {
          failed++;
          continue;
        }
        var res = await self.api.upload(item);
        if (res && res.ok === true) {
          await self.store.delete(item.upload_id);
          self._sentLog.push({
            upload_id: item.upload_id,
            kind: item.kind,
            file: res.file || "",
            drive_id: res.drive_id || "",
            technique: (item.meta && item.meta.technique) || "",
            player: (item.meta && item.meta.player) || "",
            duplicate: Boolean(res.duplicate),
            time: new Date().toISOString()
          });
          if (self._sentLog.length > 50) {
            self._sentLog = self._sentLog.slice(-50);
          }
          savePersistedSent(self._sentLog);
          sent++;
        } else {
          var code = (res && res.error) ? String(res.error) : "unknown";
          item.status = "failed";
          item.tries = (item.tries || 0) + 1;
          item.last_error = errorToThai(code);
          if (code === "unauthorized") {
            item.authFailed = true;
            item.authFailedToken = self.api.token;
          } else {
            item.authFailed = false;
          }
          await self.store.put(item);
          failed++;
        }
      }
      return { sent: sent, failed: failed };
    })();
    try {
      return await this._flushing;
    } finally {
      this._flushing = null;
    }
  };

  var api = {
    Api: Api,
    Queue: Queue,
    MemoryStore: MemoryStore,
    IdbStore: IdbStore,
    errorToThai: errorToThai
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.Api = Api;
    root.Queue = Queue;
    root.MemoryStore = MemoryStore;
    root.IdbStore = IdbStore;
    root.UploaderMod = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
