import { useCallback, useEffect, useRef, useState } from "react";
import type { Exercise } from "../engine/schema";

export interface Attempt {
  a: Record<string, unknown>;
  s: Record<string, string>;
  t0: number;
  c: number;
  o?: Record<string, string[]>;
  sub?: { t1: number; payload: string };
}
export const attemptKey = (id: string, version: number) => `ex:${id}:v${version}`;

export function readAttempt(id: string, version: number): Attempt | null {
  try { const t = localStorage.getItem(attemptKey(id, version)); return t ? JSON.parse(t) : null; } catch { return null; }
}
export function attemptStatus(id: string, version: number, total: number): { state: "new" | "doing" | "done"; answered: number } {
  const a = readAttempt(id, version);
  if (!a) return { state: "new", answered: 0 };
  if (a.sub) return { state: "done", answered: Object.keys(a.a).length };
  const answered = Object.values(a.a).filter((v) => !(v === "" || v == null || (Array.isArray(v) && !v.length))).length;
  return { state: answered ? "doing" : "new", answered: Math.min(answered, total) };
}

export interface PastAttempt { t1: number; payload: string; answered: number; total: number }
const histKey = (id: string, version: number) => `hist:${id}:v${version}`;
export function readHistory(id: string, version: number): PastAttempt[] {
  try { const x = JSON.parse(localStorage.getItem(histKey(id, version)) ?? "[]"); return Array.isArray(x) ? x : []; } catch { return []; }
}
/** Xoá một lần (theo thời điểm nộp) hoặc toàn bộ lịch sử của bài. */
export function deleteHistory(id: string, version: number, t1?: number) {
  try { const rest = t1 === undefined ? [] : readHistory(id, version).filter((h) => h.t1 !== t1); if (rest.length) localStorage.setItem(histKey(id, version), JSON.stringify(rest)); else localStorage.removeItem(histKey(id, version)); } catch { /* bỏ qua */ }
}
function pushHistory(id: string, version: number, p: PastAttempt) {
  try { localStorage.setItem(histKey(id, version), JSON.stringify([p, ...readHistory(id, version)].slice(0, 10))); } catch { /* đầy bộ nhớ */ }
}

const shuffled = <T,>(xs: T[]) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Bài đang làm, tự lưu vào localStorage với khoá ex:<id>:v<version>. */
export function useAttempt(ex: Exercise) {
  const key = attemptKey(ex.id, ex.version);
  const fresh = (): Attempt => {
    const o = ex.shuffle ? Object.fromEntries(ex.questions.filter((q) => q.options?.length && (q.type === "single" || q.type === "multi")).map((q) => [q.id, shuffled(q.options!.map((x) => x.id))])) : undefined;
    return { a: {}, s: {}, t0: Math.floor(Date.now() / 1000), c: 0, o };
  };
  const init = (): Attempt => readAttempt(ex.id, ex.version) ?? fresh();
  const [att, setAtt] = useState<Attempt>(init);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; if (!readAttempt(ex.id, ex.version)) return; }
    try { localStorage.setItem(key, JSON.stringify(att)); setSavedAt(new Date()); } catch { /* đầy bộ nhớ */ }
  }, [att, key, ex.id, ex.version]);

  const setAnswer = useCallback((qid: string, v: unknown) => setAtt((p) => (p.sub ? p : { ...p, a: { ...p.a, [qid]: v } })), []);
  const setStudent = useCallback((k: string, v: string) => setAtt((p) => (p.sub ? p : { ...p, s: { ...p.s, [k]: v } })), []);
  const addCheck = useCallback(() => setAtt((p) => ({ ...p, c: p.c + 1 })), []);
  const markSubmitted = useCallback((sub: Attempt["sub"]) => setAtt((p) => ({ ...p, sub })), []);
  /** Làm lại: nếu bài đã nộp thì lưu lần đó vào lịch sử để vẫn lấy lại được link; xáo lại phương án; giữ thông tin người học. */
  const reset = useCallback(() => {
    if (att.sub) pushHistory(ex.id, ex.version, { t1: att.sub.t1, payload: att.sub.payload, answered: Object.values(att.a).filter((v) => !(v === "" || v == null || (Array.isArray(v) && !v.length))).length, total: ex.questions.length });
    localStorage.removeItem(key); setAtt({ ...fresh(), s: att.s }); setSavedAt(null);
  }, [key, att, ex]); // eslint-disable-line
  return { att, savedAt, setAnswer, setStudent, addCheck, markSubmitted, reset };
}
