import type { AnswerSpec } from "./schema";

export interface NormOpts {
  caseSensitive?: boolean; ignoreDiacritics?: boolean; ignoreSpaces?: boolean;
}

/** Chuẩn hoá chuỗi: NFC, bỏ khoảng trắng đầu cuối, gộp khoảng trắng, không phân biệt hoa thường. */
export function normalize(s: string, o: NormOpts = {}): string {
  let t = String(s ?? "").normalize("NFC").trim().replace(/\s+/g, " ");
  if (!o.caseSensitive) t = t.toLowerCase();
  if (o.ignoreDiacritics) t = t.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
  if (o.ignoreSpaces) t = t.replace(/\s+/g, "");
  return t.normalize("NFC");
}

export const normOpts = (a: AnswerSpec): NormOpts => ({
  caseSensitive: a.caseSensitive, ignoreDiacritics: a.ignoreDiacritics, ignoreSpaces: a.ignoreSpaces,
});

/** Đọc số, chấp nhận dấu phẩy thập phân. */
export function parseNumber(s: string): number {
  const t = String(s ?? "").trim().replace(/\s/g, "").replace(",", ".");
  if (t === "" || !/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t)) return NaN;
  return Number(t);
}

export function stableStringify(v: unknown): string {
  if (Array.isArray(v)) return "[" + v.map(stableStringify).join(",") + "]";
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return "{" + Object.keys(o).sort().map((k) => JSON.stringify(k) + ":" + stableStringify(o[k])).join(",") + "}";
  }
  return JSON.stringify(v);
}
