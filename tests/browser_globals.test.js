// Loads the app scripts the way index.html does (classic <script> tags, no require/module),
// then constructs every class app.js uses. Catches globals that only resolve under Node's require.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1])
  .filter((s) => s !== "app.js"); // app.js needs a DOM; its globals are exercised below

const sandbox = {
  console,
  performance: { now: () => Date.now() },
  setTimeout, clearTimeout, setInterval, clearInterval,
  AbortController, TextEncoder, TextDecoder, Map, Set,
};
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const s of scripts) {
  vm.runInContext(fs.readFileSync(path.join(root, s), "utf8"), sandbox, { filename: s });
}
sandbox.__model = JSON.parse(fs.readFileSync(path.join(root, "model.json"), "utf8"));
sandbox.__rules = JSON.parse(fs.readFileSync(path.join(root, "coach_rules.json"), "utf8"));

const out = vm.runInContext(`
  (function () {
    var st = new StabilityTest({ durationS: 10 });
    st.addPacket(1); st.addPacket(2); st.addPacket(5);
    var lt = new LatencyTest({ model: __model, rules: __rules });
    var still = new StillTest({ phase: "still", rules: __rules });
    var rec = new Recorder({ technique: "topspin", player: "p1", ageGroup: "child" });
    var q = new Queue({ store: new MemoryStore(), api: new Api({}) });
    var pc = new PacketCounter();
    return { lost: st.counter.lost, ok: !!(lt && still && rec && q && pc),
             player: validatePlayer(" P1 ").value, techs: TECHNIQUES.length };
  })()
`, sandbox);

assert.equal(out.ok, true);
assert.equal(out.lost, 2);
assert.equal(out.player, "p1");
assert.equal(out.techs, 5);
console.log("OK browser_globals (" + scripts.length + " scripts)");
