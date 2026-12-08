// รันทุกไฟล์ *.test.js ในโฟลเดอร์นี้ ล้มเมื่อมีไฟล์ใดไม่ผ่าน
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const files = fs.readdirSync(__dirname).filter((f) => f.endsWith(".test.js")).sort();
let failed = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, [path.join(__dirname, f)], { encoding: "utf8" });
  process.stdout.write(r.stdout || "");
  if (r.status !== 0) { failed++; process.stderr.write(r.stderr || ""); console.log("FAIL " + f); }
}
if (failed) { console.log(failed + " test file(s) failed"); process.exit(1); }
console.log("all " + files.length + " test file(s) passed");
