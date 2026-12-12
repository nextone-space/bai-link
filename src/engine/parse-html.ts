import { MetaSchema, QUESTION_TYPES, type AnswerSpec, type CompileIssue, type Meta, type Option, type Question, type QuestionType } from "./schema";
import { hasAutoAnswer } from "./parse-md";

export interface ParsedHtml { meta?: Meta; html: string; questions: Question[]; issues: CompileIssue[] }

const lineOf = (s: string, idx: number) => s.slice(0, idx).split("\n").length;
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);

function attrsOf(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /([^\s=<>"'/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  const inner = tag.replace(/^<\s*[\w-]+/, "").replace(/\/?>$/, "");
  let m: RegExpExecArray | null;
  while ((m = re.exec(inner))) out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  return out;
}

/** Tìm vị trí kết thúc của phần tử mở tại `start` (cân bằng thẻ cùng tên). */
function elementEnd(html: string, start: number, name: string): number {
  const re = new RegExp(`<(/?)${name}\\b[^>]*>`, "gi");
  re.lastIndex = start; let depth = 0; let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (m[1]) { if (--depth === 0) return m.index + m[0].length; }
    else if (!/\/>$/.test(m[0])) depth++;
  }
  return html.length;
}

function jsonScript(html: string, id: string): { json?: unknown; start: number; end: number; err?: string } | null {
  const re = new RegExp(`<script\\b[^>]*\\bid=["']${id}["'][^>]*>([\\s\\S]*?)</script>`, "i");
  const m = re.exec(html);
  if (!m) return null;
  try { return { json: JSON.parse(m[1]), start: m.index, end: m.index + m[0].length }; }
  catch (e) { return { start: m.index, end: m.index + m[0].length, err: (e as Error).message }; }
}

export function parseHtml(srcIn: string): ParsedHtml {
  let html = srcIn.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const issues: CompileIssue[] = [];
  let meta: Meta | undefined;

  const ms = jsonScript(html, "exercise-meta");
  if (!ms) issues.push({ line: 1, message: 'Thiếu <script type="application/json" id="exercise-meta">' });
  else if (ms.err) issues.push({ line: lineOf(html, ms.start), message: "exercise-meta không phải JSON hợp lệ: " + ms.err });
  else {
    const r = MetaSchema.safeParse(ms.json);
    if (r.success) meta = r.data;
    else for (const e of r.error.issues) issues.push({ line: lineOf(html, ms.start), message: `exercise-meta: ${e.path.join(".")} — ${e.message}` });
  }
  let answers: Record<string, any> = {};
  const as = jsonScript(html, "exercise-answers");
  if (as) {
    if (as.err) issues.push({ line: lineOf(html, as.start), message: "exercise-answers không phải JSON hợp lệ: " + as.err });
    else answers = (as.json ?? {}) as Record<string, any>;
  }

  // câu hỏi
  const qs: Question[] = [];
  const qRe = /<([a-z][\w-]*)\b[^>]*\bdata-question\s*=\s*["']([^"']+)["'][^>]*>/gi;
  const ranges: { id: string; start: number; end: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = qRe.exec(html))) {
    const a = attrsOf(m[0]); const id = m[2]; const line = lineOf(html, m.index);
    const type = (a["data-type"] ?? "") as QuestionType;
    if (!QUESTION_TYPES.includes(type)) { issues.push({ line, message: `Câu ${id}: data-type "${a["data-type"] ?? ""}" không hợp lệ` }); continue; }
    if (qs.some((q) => q.id === id)) { issues.push({ line, message: `Trùng id câu hỏi "${id}" trong cùng file` }); continue; }
    const points = a["data-points"] === undefined ? 1 : Number(a["data-points"]);
    qs.push({ id, type, points: Number.isFinite(points) ? points : 1, prompt: "", line });
    ranges.push({ id, start: m.index, end: elementEnd(html, m.index, m[1]) });
  }

  // ô nhập: gom theo tên
  const inputs: { name: string; type: string; value?: string; idx: number }[] = [];
  const iRe = /<(input|textarea|select)\b[^>]*>/gi;
  while ((m = iRe.exec(html))) {
    const a = attrsOf(m[0]);
    if (a.name) inputs.push({ name: a.name, type: (a.type ?? m[1]).toLowerCase(), value: a.value, idx: m.index });
  }
  for (const q of qs) {
    const own = (n: string) => inputs.filter((x) => x.name === n);
    if (q.type === "single" || q.type === "multi") {
      const list = own(q.id);
      if (!list.length) issues.push({ line: q.line!, message: `Câu ${q.id} (${q.type}) không có ô nhập name="${q.id}"` });
      q.options = list.filter((x) => x.value !== undefined).map((x): Option => ({ id: x.value!, text: "" }));
    } else if (q.type === "fill") {
      const list = inputs.filter((x) => x.name.startsWith(q.id + "."));
      if (!list.length) issues.push({ line: q.line!, message: `Câu ${q.id} (fill) không có ô nhập name="${q.id}.<ô>"` });
      q.blanks = [...new Set(list.map((x) => x.name.slice(q.id.length + 1)))];
    } else if (q.type === "text" || q.type === "number" || q.type === "long" || q.type === "code") {
      if (!own(q.id).length) issues.push({ line: q.line!, message: `Câu ${q.id} (${q.type}) không có ô nhập name="${q.id}"` });
    }
  }

  // đáp án
  const BOOLS = ["caseSensitive", "trim", "ignoreDiacritics", "ignoreSpaces", "partial"] as const;
  for (const q of qs) {
    const y = answers[q.id];
    if (y === undefined || y === null) continue;
    const spec: AnswerSpec = {};
    if (q.type === "fill") {
      spec.blanks = {};
      for (const [k, v] of Object.entries(y)) {
        if ((BOOLS as readonly string[]).includes(k)) { (spec as any)[k] = v; continue; }
        spec.blanks[k] = (Array.isArray(v) ? v : [v]).map(String);
      }
      for (const b of q.blanks ?? []) if (!spec.blanks[b]) issues.push({ line: q.line!, message: `Câu ${q.id}: ô ${b} không có đáp án` });
      for (const k of Object.keys(spec.blanks)) if (!(q.blanks ?? []).includes(k)) issues.push({ line: q.line!, message: `Câu ${q.id}: đáp án thừa khoá "${k}"` });
    } else {
      for (const k of [...BOOLS, "regex", "rubric", "tolerance", "value", "equals", "accept", "correct"] as const) if (y[k] !== undefined) (spec as any)[k] = y[k];
      if (spec.accept && !Array.isArray(spec.accept)) spec.accept = [String(spec.accept)];
      if (q.type === "number" && spec.value !== undefined) { spec.value = Number(spec.value); spec.tolerance = Number(spec.tolerance ?? 0); }
    }
    if (q.type === "single" && (typeof spec.correct !== "string")) if (spec.correct !== undefined) issues.push({ line: q.line!, message: `Câu ${q.id}: single cần correct là một mã` });
    if (q.type === "multi" && spec.correct !== undefined && !Array.isArray(spec.correct)) issues.push({ line: q.line!, message: `Câu ${q.id}: multi cần correct là mảng` });
    q.answer = spec;
  }
  for (const q of qs) if ((q.type === "single") && q.answer?.correct === undefined && answers[q.id] !== undefined) issues.push({ line: q.line!, message: `Câu ${q.id}: thiếu correct` });

  // gỡ lời giải ra khỏi HTML, gắn với câu hỏi đứng trước
  const eRe = /<([a-z][\w-]*)\b[^>]*\bdata-explain\b[^>]*>/gi;
  const cuts: { s: number; e: number }[] = [];
  while ((m = eRe.exec(html))) {
    const end = elementEnd(html, m.index, m[1]);
    const a = attrsOf(m[0]);
    const q = qs.find((x) => x.id === a["data-explain"]) ?? qs.find((x, i) => { const r = ranges.find((r) => r.id === x.id)!; return r.start <= m!.index && m!.index < r.end; });
    if (q) {
      const innerStart = html.indexOf(">", m.index) + 1;
      const innerEnd = html.lastIndexOf("</", end);
      q.explain = html.slice(innerStart, innerEnd).trim();
    }
    cuts.push({ s: m.index, e: end });
    eRe.lastIndex = end;
  }
  if (as) cuts.push({ s: as.start, e: as.end });
  for (const c of cuts.sort((a, b) => b.s - a.s)) html = html.slice(0, c.s) + html.slice(c.e);

  const cleaned = html;
  if (meta?.selfCheck) {
    if (meta.answerMode === "private") issues.push({ line: 1, message: "selfCheck: true không dùng được với answerMode: private" });
    else for (const q of qs) if (q.type !== "long" && q.type !== "code" && q.type !== "custom" && !hasAutoAnswer(q)) issues.push({ line: q.line ?? 1, message: `selfCheck: true nhưng câu ${q.id} (${q.type}) thiếu đáp án` });
  }
  return { meta, html: cleaned, questions: qs, issues };
}
