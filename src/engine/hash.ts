const enc = new TextEncoder();

export async function sha256Hex(s: string): Promise<string> {
  const buf = await globalThis.crypto.subtle.digest("SHA-256", enc.encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** 16 ký tự hex đầu — dùng để băm đáp án. */
export const answerHash = async (s: string) => (await sha256Hex(s)).slice(0, 16);
/** 8 ký tự hex đầu — dùng cho hash nội dung và mã kiểm link. */
export const shortHash = async (s: string) => (await sha256Hex(s)).slice(0, 8);
