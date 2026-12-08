// Verify technique YouTube links and reference pose SVG guides are present in the record UI.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const appJs = fs.readFileSync(path.join(root, "app.js"), "utf8");

assert.ok(html.includes('id="techGuide"'), "index.html missing #techGuide");
assert.ok(html.includes('id="refGuide"'), "index.html missing #refGuide");

const expectedYt = [
  "https://www.youtube.com/watch?v=Jpqo4s6M4GQ",
  "https://www.youtube.com/watch?v=M4q_pRQI6Sk",
  "https://www.youtube.com/watch?v=x6wQmAoTA_o",
  "https://www.youtube.com/watch?v=V021kGUUTsU",
  "https://www.youtube.com/watch?v=mC0H6OLL_4M",
  "https://www.youtube.com/watch?v=T8dHrFpZ8LA",
  "https://www.youtube.com/watch?v=vnaY6ltLY-g"
];
for (const url of expectedYt) {
  assert.ok(appJs.includes(url), "missing YouTube link: " + url);
}

assert.ok(appJs.includes("function refSvg(key)"), "missing refSvg");
for (const ref of ["ref_flat", "ref_side", "ref_vertical"]) {
  assert.ok(new RegExp("\\b" + ref + "\\s*:\\s*\\{").test(appJs), "missing REF_INFO for " + ref);
  assert.ok(new RegExp("\\b" + ref + "\\s*:\\s*\"<").test(appJs), "missing SVG body for " + ref);
}

console.log("OK guide (7 YouTube links, 3 ref SVGs)");
