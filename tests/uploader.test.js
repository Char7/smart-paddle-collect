const assert = require("node:assert/strict");
const path = require("node:path");

const root = path.join(__dirname, "..");
const { Api, Queue, MemoryStore, IdbStore } = require(path.join(root, "uploader.js"));

async function run() {
  // 1. test_add_and_flush_success
  {
    const store = new MemoryStore();
    const calls = [];
    const api = new Api({
      url: "https://example.invalid/exec",
      token: "tok-12345",
      fetchFn: async (url, init) => {
        calls.push({ url, init, body: JSON.parse(init.body) });
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: true, file: "topspin_p1_1.csv", drive_id: "d1", duplicate: false })
        };
      }
    });
    let seq = 1;
    const q = new Queue({ store, api, uuid: () => "uuid-" + (seq++) });
    const item = await q.add({ kind: "file", meta: { technique: "topspin", player: "p1" }, csv: "1,1,0,0,1,0,0,0\n" });
    assert.equal(item.status, "pending");
    assert.equal(item.upload_id, "uuid-1");

    const res = await q.flush();
    assert.deepEqual(res, { sent: 1, failed: 0 });
    assert.equal((await q.list()).length, 0);
    assert.equal(q.getSent().length, 1);
    assert.equal(q.getSent()[0].file, "topspin_p1_1.csv");
    assert.equal(calls[0].init.headers["Content-Type"], "text/plain;charset=utf-8");
    assert.equal(calls[0].body.action, "upload");
    assert.equal(calls[0].body.token, "tok-12345");
  }

  // 2. test_retry_after_timeout_keeps_one_item (Review Focus #1)
  {
    const store = new MemoryStore();
    const sentIds = [];
    let attempt = 0;
    const api = new Api({
      url: "https://example.invalid/exec",
      token: "tok-12345",
      fetchFn: async (_url, init) => {
        attempt++;
        const b = JSON.parse(init.body);
        sentIds.push(b.upload_id);
        if (attempt === 1) {
          const err = new Error("Aborted");
          err.name = "AbortError";
          throw err;
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: true, file: "push_p1_1.csv", drive_id: "d2", duplicate: true })
        };
      }
    });
    const q = new Queue({ store, api, uuid: () => "retry-uuid-1" });
    await q.add({ kind: "file", meta: { technique: "push", player: "p1" }, csv: "x\n" });

    const r1 = await q.flush();
    assert.deepEqual(r1, { sent: 0, failed: 1 });
    const itemsAfter1 = await q.list();
    assert.equal(itemsAfter1.length, 1);
    assert.equal(itemsAfter1[0].status, "failed");
    assert.equal(itemsAfter1[0].tries, 1);

    const r2 = await q.flush();
    assert.deepEqual(r2, { sent: 1, failed: 0 });
    assert.equal((await q.list()).length, 0);
    assert.deepEqual(sentIds, ["retry-uuid-1", "retry-uuid-1"]);
  }

  // 3. test_server_error_marks_failed_and_keeps
  {
    const store = new MemoryStore();
    const api = new Api({
      url: "https://example.invalid/exec",
      token: "tok",
      fetchFn: async () => ({
        ok: true,
        status: 200,
        json: async () => ({ ok: false, error: "server_error" })
      })
    });
    const q = new Queue({ store, api, uuid: () => "srv-1" });
    await q.add({ kind: "file", meta: { technique: "block", player: "p1" }, csv: "x\n" });
    const res = await q.flush();
    assert.deepEqual(res, { sent: 0, failed: 1 });
    const items = await q.list();
    assert.equal(items.length, 1);
    assert.equal(items[0].status, "failed");
    assert.equal(items[0].tries, 1);
    assert.ok(items[0].last_error.length > 0);
  }

  // 4. test_queue_survives_reload (Review Focus #2)
  {
    const store = new MemoryStore();
    const apiOffline = new Api({
      url: "https://example.invalid/exec",
      token: "tok",
      fetchFn: async () => { throw new Error("network down"); }
    });
    const q1 = new Queue({ store, api: apiOffline, uuid: () => "reload-1" });
    await q1.add({ kind: "file", meta: { technique: "flick", player: "p2" }, csv: "z\n" });

    const apiOnline = new Api({
      url: "https://example.invalid/exec",
      token: "tok",
      fetchFn: async () => ({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, file: "flick_p2_1.csv", drive_id: "d3", duplicate: false })
      })
    });
    const q2 = new Queue({ store, api: apiOnline });
    const before = await q2.list();
    assert.equal(before.length, 1);
    assert.equal(before[0].upload_id, "reload-1");

    const res = await q2.flush();
    assert.deepEqual(res, { sent: 1, failed: 0 });
    assert.equal((await q2.list()).length, 0);
  }

  // 5. test_unauthorized_not_retried_forever
  {
    const store = new MemoryStore();
    let fetchCount = 0;
    const api = new Api({
      url: "https://example.invalid/exec",
      token: "bad-token",
      fetchFn: async () => {
        fetchCount++;
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: false, error: "unauthorized" })
        };
      }
    });
    const q = new Queue({ store, api, uuid: () => "auth-1" });
    await q.add({ kind: "file", meta: { technique: "attack", player: "p1" }, csv: "a\n" });

    const r1 = await q.flush();
    assert.deepEqual(r1, { sent: 0, failed: 1 });
    const items = await q.list();
    assert.equal(items.length, 1);
    assert.equal(items[0].status, "failed");
    assert.ok(/[\u0E00-\u0E7F]/.test(items[0].last_error), "expected Thai error: " + items[0].last_error);

    // Second flush with same bad token must not keep hammering server
    const r2 = await q.flush();
    assert.deepEqual(r2, { sent: 0, failed: 1 });
    assert.equal(fetchCount, 1, "unauthorized item should not be retried with same token");
  }

  // 6. test_flush_sends_oldest_first
  {
    const store = new MemoryStore();
    const order = [];
    const api = new Api({
      url: "https://example.invalid/exec",
      token: "tok-12345",
      fetchFn: async (_url, init) => {
        order.push(JSON.parse(init.body).upload_id);
        return { ok: true, status: 200, json: async () => ({ ok: true, file: "f.csv" }) };
      }
    });
    const q = new Queue({ store, api });
    await store.put({ upload_id: "newer", kind: "file", meta: {}, csv: "x", created_at: "2026-12-08T10:00:02.000Z" });
    await store.put({ upload_id: "older", kind: "file", meta: {}, csv: "x", created_at: "2026-12-08T10:00:01.000Z" });
    const r = await q.flush();
    assert.deepEqual(r, { sent: 2, failed: 0 });
    assert.deepEqual(order, ["older", "newer"]);
  }

  // 7. test_retry_auth_not_swallowed_by_running_flush
  {
    const store = new MemoryStore();
    let release;
    const gate = new Promise((res) => { release = res; });
    let calls = 0;
    const api = new Api({
      url: "https://example.invalid/exec",
      token: "old-token",
      fetchFn: async (_url, init) => {
        calls++;
        const b = JSON.parse(init.body);
        if (b.upload_id === "slow") await gate;
        if (b.token === "old-token" && b.upload_id === "auth") {
          return { ok: true, status: 200, json: async () => ({ ok: false, error: "unauthorized" }) };
        }
        return { ok: true, status: 200, json: async () => ({ ok: true, file: "f.csv" }) };
      }
    });
    const q = new Queue({ store, api });
    await store.put({ upload_id: "auth", kind: "file", meta: {}, csv: "x", created_at: "2026-12-08T10:00:00.000Z" });
    const r0 = await q.flush();
    assert.deepEqual(r0, { sent: 0, failed: 1 });
    await store.put({ upload_id: "slow", kind: "file", meta: {}, csv: "x", created_at: "2026-12-08T10:00:05.000Z" });
    const auto = q.flush(); // automatic flush starts and blocks on "slow"; "auth" is skipped (same token)
    await new Promise((res) => setTimeout(res, 5));
    api.token = "new-token";
    const manual = q.flush({ retryAuth: true });
    release();
    await auto;
    const rm = await manual;
    assert.equal(rm.sent, 1, "manual retry must run its own pass and send the auth item");
    assert.equal((await q.list()).length, 0);
  }

  assert.equal(typeof IdbStore, "function");
  console.log("OK uploader (7 tests)");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
