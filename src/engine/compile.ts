import { parseMarkdown, hasAutoAnswer } from "./parse-md";
import { parseHtml } from "./parse-html";
import { answerHash, shortHash } from "./hash";
import { normalize, normOpts, stableStringify } from "./normalize";
import type { AnswerSpec, CompileIssue, Exercise, Question } from "./schema";

export interface AnswerKey {
  id: string; version: number;
  answers: Record<string, AnswerSpec>;
  explain: Record<string, string>;
}
export interface Compiled { exercise?: Exercise; key?: AnswerKey; issues: CompileIssue[]; warnings: string[] }

export const optHashInput = (exId: string, qid: string, opt: string, sel: boolean) => `${exId}:${qid}:${opt}:${sel ? 1 : 0}`;
export const textHashInput = (exId: string, qid: string, blank: string | null, norm: string) => `${exId}:${qid}:${blank ?? ""}:${norm}`;
export const equalsHashInput = (exId: string, qid: string, v: unknown) => `${exId}:${qid}:${stableStringify(v)}`;

async function hashQuestion(exId: string, q: Question, warnings: string[]): Promise<void> {
  const a = q.answer; if (!a) return;
  if ((q.type === "single" || q.type === "multi") && a.correct !== undefined) {
    const correct = new Set(Array.isArray(a.correct) ? a.correct : [a.correct]);
    a.optHashes = {};
    for (const o of q.options ?? []) a.optHashes[o.id] = await answerHash(optHashInput(exId, q.id, o.id, correct.has(o.id)));
    delete a.correct;
  } else if (q.type === "text" && a.accept?.length) {
    a.hashes = await Promise.all(a.accept.map((x) => answerHash(textHashInput(exId, q.id, null, normalize(x, normOpts(a))))));
    delete a.accept;
  } else if (q.type === "fill" && a.blanks) {
    a.blankHashes = {};
    for (const [b, list] of Object.entries(a.blanks))
      a.blankHashes[b] = await Promise.all(list.map((x) => answerHash(textHashInput(exId, q.id, b, normalize(x, normOpts(a))))));
    delete a.blanks;
  } else if (q.type === "custom" && a.equals !== undefined) {
    a.equalsHash = await answerHash(equalsHashInput(exId, q.id, a.equals));
    delete a.equals;
  } else if (q.type === "number" && a.value !== undefined) {
    warnings.push(`Câu ${q.id}: number không băm được, đáp án vẫn nằm dạng chữ trong bản deploy`);
  }
  if (q.type === "text" && a.regex) warnings.push(`Câu ${q.id}: regex không băm được, vẫn nằm dạng chữ trong bản deploy`);
}

/** Biên dịch một file bài tập (md/html) thành mô hình để đưa lên web; chạy lúc build và trong dev server. */
export async function compileExercise(source: string, path: string): Promise<Compiled> {
  const format = path.toLowerCase().endsWith(".html") ? "html" : "md";
  const hash = await shortHash(source);
  const warnings: string[] = [];
  const p = format === "md" ? parseMarkdown(source) : parseHtml(source);
  const issues = [...p.issues];
  if (!p.meta || issues.length) return { issues, warnings };
  const meta = p.meta;
  const questions = p.questions.map((q) => structuredClone(q));
  const ex: Exercise = {
    ...meta, format, path, hash, questions,
    blocks: format === "md" ? (p as ReturnType<typeof parseMarkdown>).blocks : [],
    html: format === "html" ? (p as ReturnType<typeof parseHtml>).html : undefined,
  };
  let key: AnswerKey | undefined;
  if (meta.answerMode === "hashed") {
    for (const q of ex.questions) { await hashQuestion(meta.id, q, warnings); delete q.explain; }
  } else if (meta.answerMode === "private") {
    key = { id: meta.id, version: meta.version, answers: {}, explain: {} };
    for (const q of ex.questions) {
      if (q.answer) { key.answers[q.id] = q.answer; delete q.answer; }
      if (q.explain) { key.explain[q.id] = q.explain; delete q.explain; }
    }
  }
  return { exercise: ex, key, issues, warnings };
}

export const exerciseMaxScore = (ex: Pick<Exercise, "questions">) => ex.questions.reduce((s, q) => s + q.points, 0);
export const exerciseHasAnswers = (ex: Pick<Exercise, "questions">) => ex.questions.some(hasAutoAnswer);
