// Check HTML asset links, sw.js FILES and CACHE, and verify no secrets or Apps Script URLs are committed.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const htmlPath = path.join(root, "index.html");
const swPath = path.join(root, "sw.js");

assert.ok(fs.existsSync(htmlPath), "missing index.html");
assert.ok(fs.existsSync(swPath), "missing sw.js");

const html = fs.readFileSync(htmlPath, "utf8");
const sw = fs.readFileSync(swPath, "utf8");

assert.ok(/var\s+CACHE\s*=\s*"smart-paddle-collect-v\d+";/.test(sw), "sw.js CACHE format");
const mFiles = sw.match(/var\s+FILES\s*=\s*(\[[\s\S]*?\]);/);
assert.ok(mFiles, "sw.js FILES array");
const swFiles = JSON.parse(mFiles[1]);
assert.ok(swFiles.includes("./"), "sw.js FILES includes ./");

// Every <script src> and <link href> in index.html must exist and be in sw.js FILES
const refs = [];
let m;
const reRef = /<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+)"/g;
while ((m = reRef.exec(html))) {
  refs.push(m[1]);
}
assert.ok(refs.length >= 8, "expected script/link refs in index.html");
for (const ref of refs) {
  assert.ok(!/^https?:\/\//i.test(ref), "no external CDN URL: " + ref);
  assert.ok(fs.existsSync(path.join(root, ref)), "missing asset referenced in HTML: " + ref);
  assert.ok(swFiles.includes(ref), "asset not listed in sw.js FILES: " + ref);
}

// Every file in sw.js FILES must exist
for (const f of swFiles) {
  if (f === "./") continue;
  assert.ok(fs.existsSync(path.join(root, f)), "missing file in sw.js FILES: " + f);
}

// No hardcoded Apps Script macro URL or hardcoded >=24 char token literal in tracked files
function walk(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === ".git" || ent.name === "node_modules") continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

for (const file of walk(root)) {
  if (/\.(png|jpg|jpeg|webp)$/i.test(file)) continue;
  const rel = path.relative(root, file).replace(/\\/g, "/");
  const txt = fs.readFileSync(file, "utf8");
  assert.ok(!/script\.google\.com\/macros\/s\//i.test(txt), "hardcoded Apps Script URL in " + rel);
  if (rel !== "tests/apps_script.test.js") {
    assert.ok(!/token\s*[:=]\s*["'][A-Za-z0-9_\-]{24,}["']/i.test(txt), "hardcoded 24+ char token in " + rel);
  }
}

console.log("OK assets (" + refs.length + " HTML refs, " + swFiles.length + " sw files)");
