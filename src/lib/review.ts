import { decodeSubmission } from "../engine/codec";
import { grade, withKey, type GradeResult } from "../engine/grade";
import type { Exercise, Submission } from "../engine/schema";
import { flatten, loadArchived, loadExercise, loadManifest } from "./content";
import { keyId } from "./teacher";
import type { AnswerKey } from "../engine/compile";

export interface Reviewed {
  sub: Submission; check: string; ex: Exercise; res: GradeResult;
  versionMismatch: boolean; // không tìm được bản đúng phiên bản
  archived: boolean;
  hashChanged: boolean;
  needsKey: boolean;
}

const cache = new Map<string, Promise<Exercise | null>>();
async function findExercise(sub: Submission): Promise<{ ex: Exercise; archived: boolean; versionMismatch: boolean } | null> {
  const m = await loadManifest();
  const all = flatten(m.tree);
  const node = all.find((n) => n.id === sub.e) ?? all.find((n) => n.path === sub.p);
  if (!node) return null;
  const load = (k: string, f: () => Promise<Exercise | null>) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k)!; };
  if (node.version === sub.ev) {
    const ex = await load(node.path + "@" + node.hash, () => loadExercise(node.path));
    return ex ? { ex, archived: false, versionMismatch: false } : null;
  }
  const old = await load(`${sub.e}@v${sub.ev}`, () => loadArchived(sub.e, sub.ev));
  if (old) return { ex: old, archived: true, versionMismatch: false };
  const ex = await load(node.path + "@" + node.hash, () => loadExercise(node.path));
  return ex ? { ex, archived: false, versionMismatch: true } : null;
}

async function devKey(ex: Exercise): Promise<AnswerKey | null> {
  if (!import.meta.env.DEV) return null;
  try { const r = await fetch(`/exercises/_keys/${keyId(ex.id, ex.version)}.json`); return r.ok ? await r.json() : null; } catch { return null; }
}

export async function reviewSubmission(input: string, keys: Record<string, AnswerKey>): Promise<Reviewed> {
  const { sub, check } = await decodeSubmission(input);
  const found = await findExercise(sub);
  if (!found) throw new Error(`Không tìm thấy bài "${sub.e}" trên site này`);
  let { ex } = found;
  const needsKeyBase = ex.answerMode === "private";
  const key = needsKeyBase ? keys[keyId(ex.id, ex.version)] ?? (await devKey(ex)) : null;
  ex = withKey(ex, key);
  const res = await grade(ex, sub.a as Record<string, unknown>);
  return {
    sub, check, ex, res, archived: found.archived, versionMismatch: found.versionMismatch,
    hashChanged: !found.archived && !found.versionMismatch && sub.h !== ex.hash, needsKey: needsKeyBase && !key,
  };
}
