import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";
import { compileExercise, exerciseHasAnswers, exerciseMaxScore, type AnswerKey } from "../src/engine/compile";
import type { CompileIssue, Exercise, Manifest, ManifestNode } from "../src/engine/schema";

export const ROOT = path.resolve(import.meta.dirname, "..");
export const CONTENT = path.join(ROOT, "content");
export const LOCK = path.join(ROOT, "content-lock.json");
const isSrc = (f: string) => /\.(md|html)$/i.test(f);
const skip = (name: string) => name.startsWith("_") || name === "assets" || name.startsWith(".") || name === "node_modules";

export interface Loaded {
  manifest: Manifest;
  exercises: Exercise[]; // kể cả bản lưu trữ
  archive: Exercise[];
  keys: AnswerKey[];
  errors: { path: string; issues: CompileIssue[] }[];
  warnings: { path: string; message: string }[];
}

const posix = (p: string) => p.split(path.sep).join("/");
const prettify = (s: string) => s.replace(/^\d+-/, "").replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());

function readFolderMeta(dir: string) {
  const f = path.join(dir, "_folder.yaml");
  if (!fs.existsSync(f)) return {} as Record<string, any>;
  try { return (YAML.parse(fs.readFileSync(f, "utf8")) ?? {}) as Record<string, any>; } catch { return {}; }
}

export async function loadContent(dir = CONTENT): Promise<Loaded> {
  const exercises: Exercise[] = []; const keys: AnswerKey[] = [];
  const errors: Loaded["errors"] = []; const warnings: Loaded["warnings"] = [];
  const seenIds = new Map<string, string>();

  async function walk(abs: string, rel: string): Promise<ManifestNode & { type: "folder" }> {
    const fm = readFolderMeta(abs);
    const node: ManifestNode & { type: "folder" } = {
      type: "folder", path: rel, title: fm.title ?? (rel ? prettify(path.basename(rel)) : "Bài tập"),
      description: fm.description, order: typeof fm.order === "number" ? fm.order : undefined, hidden: fm.hidden === true, children: [],
    };
    const entries = fs.readdirSync(abs, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, "en"));
    const folders: (ManifestNode & { type: "folder" })[] = []; const exs: ManifestNode[] = [];
    for (const e of entries) {
      if (e.isDirectory()) { if (!skip(e.name)) folders.push(await walk(path.join(abs, e.name), rel ? `${rel}/${e.name}` : e.name)); continue; }
      if (!isSrc(e.name) || e.name.startsWith("_")) continue;
      const p = rel ? `${rel}/${e.name}` : e.name;
      if (!/^[a-z0-9][a-z0-9._-]*$/.test(e.name)) {
        errors.push({ path: p, issues: [{ line: 0, message: "Tên file chỉ dùng chữ thường không dấu, số và dấu gạch ngang: 01-menh-de.md" }] }); continue;
      }
      const res = await compileExercise(fs.readFileSync(path.join(abs, e.name), "utf8"), p);
      for (const w of res.warnings) warnings.push({ path: p, message: w });
      if (!res.exercise) { errors.push({ path: p, issues: res.issues }); continue; }
      const ex = res.exercise;
      if (seenIds.has(ex.id)) { errors.push({ path: p, issues: [{ line: 1, message: `id "${ex.id}" trùng với file ${seenIds.get(ex.id)}` }] }); continue; }
      seenIds.set(ex.id, p);
      exercises.push(ex); if (res.key) keys.push(res.key);
      exs.push({
        type: "exercise", path: p, id: ex.id, version: ex.version, title: ex.title, description: ex.description, format: ex.format,
        questions: ex.questions.length, maxScore: exerciseMaxScore(ex), hasAnswers: exerciseHasAnswers(ex), selfCheck: ex.selfCheck,
        answerMode: ex.answerMode, hash: ex.hash, types: [...new Set(ex.questions.map((q) => q.type))], timeLimit: ex.timeLimit,
      });
    }
    folders.sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9) || a.path.localeCompare(b.path));
    node.children = [...folders, ...exs];
    return node;
  }

  const tree = fs.existsSync(dir) ? await walk(dir, "") : ({ type: "folder", path: "", title: "Bài tập", children: [] } as ManifestNode & { type: "folder" });

  // bản lưu trữ _archive/<id>@v<n>.<ext>
  const archive: Exercise[] = [];
  const ad = path.join(dir, "_archive");
  if (fs.existsSync(ad)) for (const f of fs.readdirSync(ad)) {
    if (!isSrc(f)) continue;
    const p = `_archive/${f}`;
    const res = await compileExercise(fs.readFileSync(path.join(ad, f), "utf8"), p);
    if (!res.exercise) { errors.push({ path: p, issues: res.issues }); continue; }
    archive.push(res.exercise); if (res.key) keys.push(res.key);
  }

  // đáp án riêng cho bản hiện tại đã có trong `keys` (gồm cả bản lưu trữ)
  const manifest: Manifest = { schema: 1, builtAt: new Date().toISOString(), tree, errors: errors.length ? errors : undefined };
  return { manifest, exercises, archive, keys, errors, warnings };
}

export interface Lock { [id: string]: { version: number; hash: string } }
export const readLock = (): Lock => (fs.existsSync(LOCK) ? JSON.parse(fs.readFileSync(LOCK, "utf8")) : {});
export const writeLock = (l: Lock) => fs.writeFileSync(LOCK, JSON.stringify(Object.fromEntries(Object.entries(l).sort()), null, 2) + "\n");

export function lockWarnings(exs: Exercise[], lock = readLock()) {
  const out: { path: string; message: string }[] = [];
  for (const ex of exs) {
    const l = lock[ex.id];
    if (l && l.version === ex.version && l.hash !== ex.hash)
      out.push({ path: ex.path, message: `Nội dung đã đổi nhưng version vẫn là ${ex.version}. Chạy npm run bump -- content/${ex.path} nếu sửa câu hỏi/đáp án.` });
  }
  return out;
}
export const lockFrom = (exs: Exercise[]): Lock => Object.fromEntries(exs.map((e) => [e.id, { version: e.version, hash: e.hash }]));

export { posix };
