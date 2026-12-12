import fs from "node:fs";
import path from "node:path";
import { CONTENT, ROOT, loadContent, lockFrom, lockWarnings, readLock, writeLock } from "./content-lib";

const args = new Set(process.argv.slice(2));
const checkOnly = args.has("--check");
const out = path.join(ROOT, "dist", "exercises");
const red = (s: string) => `\x1b[31m${s}\x1b[0m`, yellow = (s: string) => `\x1b[33m${s}\x1b[0m`;

const L = await loadContent();
let bad = 0;
for (const e of L.errors) for (const i of e.issues) { bad++; console.error(red(`✗ content/${e.path}${i.line ? ":" + i.line : ""}  ${i.message}`)); }
for (const w of [...L.warnings, ...lockWarnings(L.exercises)]) console.warn(yellow(`! content/${w.path}  ${w.message}`));
if (bad) { console.error(red(`\n${bad} lỗi — dừng.`)); process.exit(1); }

if (args.has("--update-lock")) { writeLock(lockFrom(L.exercises)); console.log("Đã ghi content-lock.json"); }
console.log(`✓ ${L.exercises.length} bài tập hợp lệ${L.archive.length ? `, ${L.archive.length} bản lưu trữ` : ""}`);
if (checkOnly) process.exit(0);

// ---- xuất ra dist/exercises
if (!fs.existsSync(path.join(ROOT, "dist"))) { console.error(red("Chưa có dist/ — chạy vite build trước.")); process.exit(1); }
fs.rmSync(out, { recursive: true, force: true });
const write = (rel: string, data: unknown) => {
  const f = path.join(out, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(data));
};
write("manifest.json", L.manifest);
for (const ex of [...L.exercises, ...L.archive]) write(ex.path + ".json", ex);
// ảnh, file đính kèm: mọi file không phải bài tập / file đặc biệt
(function copy(dir: string, rel: string) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".") || e.name === "_archive" || e.name === "node_modules") continue;
    const abs = path.join(dir, e.name), r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) copy(abs, r);
    else if (!/\.(md|html)$/i.test(e.name) && !e.name.startsWith("_")) { fs.mkdirSync(path.dirname(path.join(out, r)), { recursive: true }); fs.copyFileSync(abs, path.join(out, r)); }
  }
})(CONTENT, "");
// đáp án riêng (nằm ngoài dist/)
const kd = path.join(ROOT, "answer-keys");
if (L.keys.length) {
  fs.mkdirSync(kd, { recursive: true });
  for (const k of L.keys) fs.writeFileSync(path.join(kd, `${k.id}@v${k.version}.json`), JSON.stringify(k, null, 2));
  console.log(`✓ ${L.keys.length} file đáp án riêng → answer-keys/ (không commit, không deploy)`);
}
console.log("✓ dist/exercises đã sẵn sàng");
