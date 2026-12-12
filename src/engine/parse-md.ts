import YAML from "yaml";
import { MetaSchema, QUESTION_TYPES, AUTO_TYPES, type AnswerSpec, type Block, type CompileIssue, type Meta, type Option, type Question, type QuestionType } from "./schema";

export interface ParsedMd { meta?: Meta; blocks: Block[]; questions: Question[]; issues: CompileIssue[] }

const FENCE = /^\s*(```|~~~)/;

export function splitFrontMatter(src: string): { fm: string | null; body: string; bodyStart: number } {
  const text = src.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  if (!text.startsWith("---\n")) return { fm: null, body: text, bodyStart: 0 };
  const end = text.indexOf("\n---", 3);
  if (end < 0) return { fm: null, body: text, bodyStart: 0 };
  const after = text.indexOf("\n", end + 1);
  const bodyStart = after < 0 ? text.length : after + 1;
  return { fm: text.slice(4, end), body: text.slice(bodyStart), bodyStart: text.slice(0, bodyStart).split("\n").length - 1 };
}

function parseAttrs(s: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /([A-Za-z_][\w-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'}]+))/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) out[m[1]] = m[2] ?? m[3] ?? m[4];
  return out;
}

const optionId = (i: number) => (i < 26 ? String.fromCharCode(97 + i) : "o" + i);

function parseQuestion(attrs: Record<string, string>, lines: string[], line: number, issues: CompileIssue[]): Question | null {
  const err = (m: string, l = line) => issues.push({ line: l, message: m });
  const id = attrs.id;
  if (!id) { err("Câu hỏi thiếu thuộc tính id"); return null; }
  const type = attrs.type as QuestionType;
  if (!QUESTION_TYPES.includes(type)) { err(`Câu ${id}: type "${attrs.type}" không hợp lệ`); return null; }
  const points = attrs.points === undefined ? 1 : Number(attrs.points);
  if (!Number.isFinite(points) || points < 0) err(`Câu ${id}: points không hợp lệ`);

  const prompt: string[] = [];
  const options: Option[] = [];
  const correctIds: string[] = [];
  let answerYaml: string | null = null; let answerLine = line;
  let hint: string | undefined; let explain: string | undefined;
  let i = 0;
  while (i < lines.length) {
    const ln = lines[i];
    if (FENCE.test(ln)) {
      const fence = ln.trim().slice(0, 3);
      const info = ln.trim().slice(3).trim();
      let j = i + 1; const buf: string[] = [];
      while (j < lines.length && !lines[j].trim().startsWith(fence)) buf.push(lines[j++]);
      if (info === "answer") { answerYaml = buf.join("\n"); answerLine = line + i + 1; }
      else prompt.push(...lines.slice(i, Math.min(j + 1, lines.length)));
      i = j + 1; continue;
    }
    const d = /^:::(hint|explain)\s*$/.exec(ln);
    if (d) {
      let j = i + 1; const buf: string[] = [];
      while (j < lines.length && !/^:::\s*$/.test(lines[j])) buf.push(lines[j++]);
      if (j >= lines.length) err(`Câu ${id}: khối :::${d[1]} không được đóng`, line + i + 1);
      const text = buf.join("\n").trim();
      if (d[1] === "hint") hint = text; else explain = text;
      i = j + 1; continue;
    }
    const o = /^\s*[-*]\s+\[( |x|X)\]\s+(.*)$/.exec(ln);
    if (o && (type === "single" || type === "multi")) {
      const oid = optionId(options.length);
      options.push({ id: oid, text: o[2].trim() });
      if (o[1] !== " ") correctIds.push(oid);
      i++; continue;
    }
    prompt.push(ln); i++;
  }

  const q: Question = { id, type, points, prompt: prompt.join("\n").trim(), line };
  if (attrs.lang) q.lang = attrs.lang;
  if (hint) q.hint = hint;
  if (explain) q.explain = explain;

  let y: Record<string, unknown> = {};
  if (answerYaml !== null) {
    try {
      const parsed = YAML.parse(answerYaml);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) y = parsed as Record<string, unknown>;
      else if (parsed != null) err(`Câu ${id}: khối answer phải là YAML dạng khoá: giá trị`, answerLine);
    } catch (e) { err(`Câu ${id}: lỗi YAML trong khối answer: ${(e as Error).message.split("\n")[0]}`, answerLine); }
  }

  const spec: AnswerSpec = {};
  const bool = (k: keyof AnswerSpec) => { if (typeof y[k] === "boolean") (spec as Record<string, unknown>)[k] = y[k]; };
  switch (type) {
    case "single":
      q.options = options;
      if (options.length < 2) err(`Câu ${id}: cần ít nhất 2 phương án - [ ] / - [x]`);
      if (correctIds.length !== 1) err(`Câu ${id}: single phải có đúng 1 dòng - [x] (đang có ${correctIds.length})`);
      else spec.correct = correctIds[0];
      break;
    case "multi":
      q.options = options;
      if (options.length < 2) err(`Câu ${id}: cần ít nhất 2 phương án - [ ] / - [x]`);
      if (correctIds.length < 1) err(`Câu ${id}: multi phải có ít nhất 1 dòng - [x]`);
      else spec.correct = correctIds;
      bool("partial");
      break;
    case "text":
      if (y.accept !== undefined) spec.accept = (Array.isArray(y.accept) ? y.accept : [y.accept]).map(String);
      if (typeof y.regex === "string") {
        try { new RegExp(y.regex); spec.regex = y.regex; } catch { err(`Câu ${id}: regex không hợp lệ`, answerLine); }
      }
      bool("caseSensitive"); bool("trim"); bool("ignoreDiacritics"); bool("ignoreSpaces");
      break;
    case "number":
      if (y.value !== undefined) {
        const v = Number(y.value);
        if (Number.isFinite(v)) spec.value = v; else err(`Câu ${id}: value phải là số`, answerLine);
        spec.tolerance = y.tolerance === undefined ? 0 : Number(y.tolerance);
      }
      break;
    case "fill": {
      const blanks = [...new Set([...q.prompt.matchAll(/\{\{\s*([A-Za-z]\w*)\s*\}\}/g)].map((m) => m[1]))];
      q.blanks = blanks;
      if (blanks.length === 0) err(`Câu ${id}: fill cần ít nhất một ô {{b1}} trong đề`);
      const keys = Object.keys(y).filter((k) => !["caseSensitive", "trim", "ignoreDiacritics", "ignoreSpaces"].includes(k));
      if (keys.length) {
        spec.blanks = {};
        for (const k of keys) spec.blanks[k] = (Array.isArray(y[k]) ? (y[k] as unknown[]) : [y[k]]).map(String);
        for (const b of blanks) if (!spec.blanks[b]) err(`Câu ${id}: ô {{${b}}} không có đáp án`, answerLine);
        for (const k of keys) if (!blanks.includes(k)) err(`Câu ${id}: đáp án thừa khoá "${k}" (đề không có {{${k}}})`, answerLine);
      }
      bool("caseSensitive"); bool("ignoreDiacritics"); bool("ignoreSpaces");
      break;
    }
    case "long": case "code":
      if (typeof y.rubric === "string") spec.rubric = y.rubric;
      break;
    case "custom":
      if (y.equals !== undefined) spec.equals = y.equals;
      if (typeof y.rubric === "string") spec.rubric = y.rubric;
      break;
  }
  if (Object.keys(spec).length) q.answer = spec;
  return q;
}

export function parseMarkdown(src: string): ParsedMd {
  const issues: CompileIssue[] = [];
  const { fm, body, bodyStart } = splitFrontMatter(src);
  let meta: Meta | undefined;
  if (fm === null) issues.push({ line: 1, message: "Thiếu front matter (khối --- ở đầu file) có id, version, title" });
  else {
    try {
      const raw = YAML.parse(fm) ?? {};
      const r = MetaSchema.safeParse(raw);
      if (r.success) meta = r.data;
      else for (const e of r.error.issues) issues.push({ line: 2, message: `Front matter: ${e.path.join(".") || "(gốc)"} — ${e.path.length && (raw as any)?.[e.path[0]] === undefined ? "thiếu hoặc " : ""}${e.message}` });
    } catch (e) { issues.push({ line: 2, message: "Front matter không phải YAML hợp lệ: " + (e as Error).message.split("\n")[0] }); }
  }

  const lines = body.split("\n");
  const blocks: Block[] = []; const questions: Question[] = [];
  let md: string[] = [];
  const flush = () => { const t = md.join("\n").trim(); if (t) blocks.push({ kind: "md", text: t }); md = []; };
  let i = 0; let inFence = false;
  while (i < lines.length) {
    const ln = lines[i];
    if (FENCE.test(ln)) inFence = !inFence;
    const m = !inFence && /^::::question\{(.*)\}\s*$/.exec(ln);
    if (m) {
      const startLine = bodyStart + i + 1;
      let j = i + 1; let f = false; const inner: string[] = [];
      while (j < lines.length) {
        if (FENCE.test(lines[j])) f = !f;
        if (!f && /^::::\s*$/.test(lines[j])) break;
        inner.push(lines[j++]);
      }
      if (j >= lines.length) { issues.push({ line: startLine, message: "Khối ::::question không được đóng bằng ::::" }); break; }
      const q = parseQuestion(parseAttrs(m[1]), inner, startLine, issues);
      if (q) {
        if (questions.some((x) => x.id === q.id)) issues.push({ line: startLine, message: `Trùng id câu hỏi "${q.id}" trong cùng file` });
        else { flush(); questions.push(q); blocks.push({ kind: "q", id: q.id }); }
      }
      i = j + 1; continue;
    }
    md.push(ln); i++;
  }
  flush();

  if (meta?.selfCheck) {
    if (meta.answerMode === "private") issues.push({ line: 2, message: "selfCheck: true không dùng được với answerMode: private" });
    else for (const q of questions) {
      if (q.type === "custom" || !AUTO_TYPES.includes(q.type)) continue;
      if (!hasAutoAnswer(q)) issues.push({ line: q.line ?? 1, message: `selfCheck: true nhưng câu ${q.id} (${q.type}) thiếu đáp án` });
    }
  }
  return { meta, blocks, questions, issues };
}

export function hasAutoAnswer(q: Question): boolean {
  const a = q.answer;
  if (!a) return false;
  switch (q.type) {
    case "single": case "multi": return a.correct !== undefined || !!a.optHashes;
    case "text": return !!(a.accept?.length || a.regex || a.hashes?.length);
    case "number": return a.value !== undefined;
    case "fill": return !!(a.blanks || a.blankHashes);
    case "custom": return a.equals !== undefined || a.equalsHash !== undefined;
    default: return false;
  }
}
