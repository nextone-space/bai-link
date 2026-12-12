import fs from "node:fs";
import path from "node:path";
import { CONTENT, readLock, writeLock } from "./content-lib";
import { compileExercise } from "../src/engine/compile";

const arg = process.argv[2];
if (!arg) { console.error("Dùng: npm run bump -- content/lop-10/toan/chuong-1-menh-de/01-menh-de.md"); process.exit(1); }
const file = path.resolve(arg); const rel = path.relative(CONTENT, file).split(path.sep).join("/");
const src = fs.readFileSync(file, "utf8");
const r = await compileExercise(src, rel);
if (!r.exercise) { console.error("File đang lỗi, sửa trước khi bump:\n" + r.issues.map((i) => `  dòng ${i.line}: ${i.message}`).join("\n")); process.exit(1); }
const ex = r.exercise; const ext = path.extname(file);
const ad = path.join(CONTENT, "_archive"); fs.mkdirSync(ad, { recursive: true });
fs.writeFileSync(path.join(ad, `${ex.id}@v${ex.version}${ext}`), src);
const next = ex.version + 1;
const out = ext === ".html"
  ? src.replace(/("version"\s*:\s*)\d+/, `$1${next}`)
  : src.replace(/^(version:\s*)\d+/m, `$1${next}`);
if (out === src) { console.error("Không tìm thấy dòng version để sửa."); process.exit(1); }
fs.writeFileSync(file, out);
const after = await compileExercise(out, rel);
const lock = readLock(); lock[ex.id] = { version: next, hash: after.exercise!.hash }; writeLock(lock);
console.log(`Đã lưu bản v${ex.version} vào content/_archive/${ex.id}@v${ex.version}${ext}; version mới: ${next}`);
