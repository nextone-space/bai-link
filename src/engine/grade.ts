import { answerHash } from "./hash";
import { normalize, normOpts, parseNumber, stableStringify } from "./normalize";
import { equalsHashInput, optHashInput, textHashInput, type AnswerKey } from "./compile";
import type { AnswerSpec, Exercise, Question } from "./schema";

export type Status = "correct" | "partial" | "wrong" | "blank" | "manual";
export interface QResult { id: string; status: Status; earned: number; max: number; auto: boolean; blanks?: Record<string, boolean> }
export interface GradeResult {
  per: Record<string, QResult>;
  autoScore: number; autoMax: number; manualMax: number; manualIds: string[]; answered: number; total: number;
}

/** Gắn đáp án từ file đáp án riêng (answerMode: private) vào bài. */
export function withKey(ex: Exercise, key?: AnswerKey | null): Exercise {
  if (!key || key.id !== ex.id) return ex;
  return {
    ...ex,
    questions: ex.questions.map((q) => ({ ...q, answer: q.answer ?? key.answers[q.id], explain: q.explain ?? key.explain[q.id] })),
  };
}

export const isBlank = (v: unknown): boolean =>
  v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0) ||
  (typeof v === "object" && !Array.isArray(v) && Object.values(v as object).every((x) => x === "" || x == null));

const fin = (q: Question, status: Status, frac: number, auto = true, blanks?: Record<string, boolean>): QResult =>
  ({ id: q.id, status, earned: Math.round(q.points * frac * 1000) / 1000, max: q.points, auto, blanks });
const manual = (q: Question, blank: boolean): QResult => ({ id: q.id, status: blank ? "blank" : "manual", earned: 0, max: q.points, auto: false });

async function textMatches(exId: string, q: Question, a: AnswerSpec, raw: string, blank: string | null, list?: string[], hashes?: string[]): Promise<boolean> {
  const n = normalize(raw, normOpts(a));
  if (list) { if (list.some((x) => normalize(x, normOpts(a)) === n)) return true; }
  if (hashes) { if (hashes.includes(await answerHash(textHashInput(exId, q.id, blank, n)))) return true; }
  if (!blank && a.regex) { try { if (new RegExp(a.regex, a.caseSensitive ? "" : "i").test(String(raw).trim())) return true; } catch { /* bỏ qua */ } }
  return false;
}

async function choiceStats(ex: Exercise, q: Question, a: AnswerSpec, chosen: string[]) {
  const opts = q.options ?? [];
  let tp = 0, fp = 0, fn = 0, total = 0;
  if (a.correct !== undefined) {
    const c = new Set(Array.isArray(a.correct) ? a.correct : [a.correct]);
    total = c.size;
    for (const id of chosen) c.has(id) ? tp++ : fp++;
    fn = total - tp;
  } else if (a.optHashes) {
    for (const o of opts) {
      const sel = chosen.includes(o.id);
      const isCorrect = (await answerHash(optHashInput(ex.id, q.id, o.id, sel))) === a.optHashes[o.id];
      if (sel) isCorrect ? (tp++, total++) : fp++;
      else if (!isCorrect) { fn++; total++; }
    }
    for (const id of chosen) if (!opts.some((o) => o.id === id)) fp++;
  }
  return { tp, fp, fn, total };
}

export async function gradeQuestion(ex: Exercise, q: Question, v: unknown): Promise<QResult> {
  const a = q.answer; const blank = isBlank(v);
  if (!a) return manual(q, blank);
  switch (q.type) {
    case "single": case "multi": {
      if (a.correct === undefined && !a.optHashes) return manual(q, blank);
      if (blank) return fin(q, "blank", 0);
      const chosen = Array.isArray(v) ? v.map(String) : [String(v)];
      const { tp, fp, fn, total } = await choiceStats(ex, q, a, chosen);
      if (q.type === "single") return tp === 1 && fp === 0 ? fin(q, "correct", 1) : fin(q, "wrong", 0);
      if (fp === 0 && fn === 0) return fin(q, "correct", 1);
      if (a.partial) { const f = Math.max(0, (tp - fp) / Math.max(total, 1)); return fin(q, f > 0 ? "partial" : "wrong", f); }
      return fin(q, "wrong", 0);
    }
    case "text": {
      if (!(a.accept?.length || a.hashes?.length || a.regex)) return manual(q, blank);
      if (blank) return fin(q, "blank", 0);
      return (await textMatches(ex.id, q, a, String(v), null, a.accept, a.hashes)) ? fin(q, "correct", 1) : fin(q, "wrong", 0);
    }
    case "number": {
      if (a.value === undefined) return manual(q, blank);
      if (blank) return fin(q, "blank", 0);
      const x = parseNumber(String(v));
      return Number.isFinite(x) && Math.abs(x - a.value) <= (a.tolerance ?? 0) + 1e-12 ? fin(q, "correct", 1) : fin(q, "wrong", 0);
    }
    case "fill": {
      const names = q.blanks ?? Object.keys(a.blanks ?? a.blankHashes ?? {});
      if (!a.blanks && !a.blankHashes) return manual(q, blank);
      if (blank) return fin(q, "blank", 0);
      const obj = (v && typeof v === "object" ? v : {}) as Record<string, string>;
      const ok: Record<string, boolean> = {}; let n = 0;
      for (const b of names) {
        const got = obj[b];
        ok[b] = !!got && (await textMatches(ex.id, q, a, String(got), b, a.blanks?.[b], a.blankHashes?.[b]));
        if (ok[b]) n++;
      }
      const f = names.length ? n / names.length : 0;
      return fin(q, f === 1 ? "correct" : f > 0 ? "partial" : "wrong", f, true, ok);
    }
    case "custom": {
      if (a.equals === undefined && a.equalsHash === undefined) return manual(q, blank);
      if (blank) return fin(q, "blank", 0);
      const eq = a.equals !== undefined ? stableStringify(a.equals) === stableStringify(v) : (await answerHash(equalsHashInput(ex.id, q.id, v))) === a.equalsHash;
      return eq ? fin(q, "correct", 1) : fin(q, "wrong", 0);
    }
    default: return manual(q, blank);
  }
}

/** Hàm chấm dùng chung cho người học (tự kiểm tra) và người dạy (mở link). */
export async function grade(ex: Exercise, answers: Record<string, unknown>): Promise<GradeResult> {
  const per: Record<string, QResult> = {};
  let autoScore = 0, autoMax = 0, manualMax = 0, answered = 0; const manualIds: string[] = [];
  for (const q of ex.questions) {
    const v = answers[q.id];
    if (!isBlank(v)) answered++;
    const r = await gradeQuestion(ex, q, v);
    per[q.id] = r;
    if (r.auto) { autoScore += r.earned; autoMax += r.max; } else { manualMax += r.max; manualIds.push(q.id); }
  }
  return { per, autoScore: Math.round(autoScore * 1000) / 1000, autoMax, manualMax, manualIds, answered, total: ex.questions.length };
}

export const fmtScore = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");
