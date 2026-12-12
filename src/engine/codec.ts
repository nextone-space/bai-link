import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import { shortHash } from "./hash";
import { SubmissionSchema, type Submission } from "./schema";

export function toBase64Url(b: Uint8Array): string {
  let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function fromBase64Url(s: string): Uint8Array {
  const t = s.replace(/-/g, "+").replace(/_/g, "/"); const bin = atob(t + "===".slice((t.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export async function encodeSubmission(sub: Submission): Promise<string> {
  const bytes = deflateSync(strToU8(JSON.stringify(sub)), { level: 9 });
  const data = toBase64Url(bytes);
  return `v1.${data}.${await shortHash(data)}`;
}

/** Nhận cả "#v1.…", "v1.…" hoặc nguyên link. */
export function extractPayload(input: string): string {
  const t = input.trim(); const i = t.indexOf("#");
  return (i >= 0 ? t.slice(i + 1) : t).replace(/\s+/g, "");
}

export async function decodeSubmission(input: string): Promise<{ sub: Submission; check: string }> {
  const [ver, data, check] = extractPayload(input).split(".");
  if (ver !== "v1") throw new Error("Định dạng link không hỗ trợ");
  if (!data || !check || (await shortHash(data)) !== check) throw new Error("Link bị thiếu hoặc bị sửa");
  let json: string;
  try { json = strFromU8(inflateSync(fromBase64Url(data))); } catch { throw new Error("Link bị thiếu hoặc bị sửa"); }
  try { return { sub: SubmissionSchema.parse(JSON.parse(json)), check }; }
  catch { throw new Error("Nội dung link không đúng cấu trúc bài nộp"); }
}

export const MAX_LINK = 4000;
