// Assert shared files match recorded SHA-256 hashes and expose expected exports.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "SHARED_SOURCES.json"), "utf8"));
const entries = manifest.files || {};
assert.ok(Object.keys(entries).length >= 7, "expected at least 7 shared entries");

for (const [rel, info] of Object.entries(entries)) {
  const full = path.join(root, rel);
  assert.ok(fs.existsSync(full), "missing shared file: " + rel);
  const hash = crypto.createHash("sha256").update(fs.readFileSync(full)).digest("hex");
  assert.equal(hash, info.sha256, rel + ": sha256 mismatch");
}

const ble = require(path.join(root, "ble.js"));
assert.equal(typeof ble.decodeDataPacket, "function", "ble.decodeDataPacket");
assert.equal(typeof ble.PacketCounter, "function", "ble.PacketCounter");
assert.equal(typeof ble.parseInfoText, "function", "ble.parseInfoText");
assert.equal(typeof ble.PaddleBLE, "function", "ble.PaddleBLE");

const Stream = require(path.join(root, "stream.js"));
assert.equal(typeof Stream.parseLog, "function", "Stream.parseLog");
assert.equal(typeof Stream.toUniform, "function", "Stream.toUniform");
assert.equal(typeof Stream.segment, "function", "Stream.segment");

const LiveSegmenter = require(path.join(root, "live_segmenter.js"));
assert.equal(typeof LiveSegmenter, "function", "LiveSegmenter");

const predict = require(path.join(root, "predict.js"));
assert.equal(typeof predict.predictProba, "function", "predictProba");

const Practice = require(path.join(root, "practice.js"));
assert.equal(typeof Practice.gateOk, "function", "Practice.gateOk");

console.log("OK shared_copy (" + Object.keys(entries).length + " files)");
