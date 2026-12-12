import { z } from "zod";

export const QUESTION_TYPES = ["single", "multi", "text", "number", "fill", "long", "code", "custom"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];
export const AUTO_TYPES: QuestionType[] = ["single", "multi", "text", "number", "fill", "custom"];

export const MetaSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9_-]*$/i, "id chỉ gồm chữ, số, - và _"),
  version: z.coerce.number().int().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  author: z.string().optional(),
  tags: z.array(z.string()).optional(),
  timeLimit: z.coerce.number().optional(),
  selfCheck: z.boolean().default(false),
  showAnswers: z.enum(["never", "after-check", "after-submit"]).default("after-check"),
  maxChecks: z.coerce.number().int().min(0).default(0),
  shuffle: z.boolean().default(false),
  studentFields: z.array(z.string()).default([]),
  dueDate: z.coerce.string().optional(),
  submitTo: z.string().optional(),
  answerMode: z.enum(["public", "hashed", "private"]).default("public"),
});
export type Meta = z.infer<typeof MetaSchema>;

/** Đáp án của một câu (dạng chuẩn hoá, dùng chung cho Markdown và HTML). */
export interface AnswerSpec {
  correct?: string | string[]; // single / multi: mã phương án
  partial?: boolean;
  accept?: string[]; // text
  regex?: string;
  caseSensitive?: boolean;
  trim?: boolean;
  ignoreDiacritics?: boolean;
  ignoreSpaces?: boolean;
  value?: number; // number
  tolerance?: number;
  blanks?: Record<string, string[]>; // fill
  equals?: unknown; // custom
  rubric?: string;
  // chế độ hashed
  optHashes?: Record<string, string>;
  hashes?: string[];
  blankHashes?: Record<string, string[]>;
  equalsHash?: string;
}

export interface Option { id: string; text: string }

export interface Question {
  id: string;
  type: QuestionType;
  points: number;
  lang?: string;
  prompt: string; // Markdown (Markdown) — rỗng với bài HTML
  options?: Option[];
  blanks?: string[]; // fill: danh sách mã ô
  answer?: AnswerSpec;
  hint?: string;
  explain?: string; // Markdown hoặc HTML (bài HTML)
  line?: number;
}

export type Block = { kind: "md"; text: string } | { kind: "q"; id: string };

export interface Exercise extends Meta {
  format: "md" | "html";
  path: string;
  hash: string;
  blocks: Block[]; // chỉ bài Markdown
  html?: string; // chỉ bài HTML
  questions: Question[];
}

export interface CompileIssue { line: number; message: string }

export type ManifestNode =
  | { type: "folder"; path: string; title: string; description?: string; order?: number; hidden?: boolean; children: ManifestNode[] }
  | {
      type: "exercise"; path: string; id: string; version: number; title: string; description?: string;
      format: "md" | "html"; questions: number; maxScore: number; hasAnswers: boolean; selfCheck: boolean;
      answerMode: "public" | "hashed" | "private"; hash: string; types: QuestionType[]; timeLimit?: number;
    };

export interface Manifest {
  schema: 1;
  builtAt: string;
  tree: ManifestNode & { type: "folder" };
  errors?: { path: string; issues: CompileIssue[] }[];
}

export const SubmissionSchema = z.object({
  v: z.literal(1),
  e: z.string(),
  p: z.string().optional(),
  ev: z.number(),
  h: z.string(),
  s: z.record(z.string(), z.string()).optional(),
  t0: z.number().optional(),
  t1: z.number().optional(),
  c: z.number().optional(),
  a: z.record(z.string(), z.unknown()),
  o: z.record(z.string(), z.array(z.string())).optional(),
});
export type Submission = z.infer<typeof SubmissionSchema>;
export type AnswerValue = string | string[] | Record<string, string> | unknown;
