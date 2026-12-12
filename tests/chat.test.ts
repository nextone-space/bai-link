import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { compileExercise } from "../src/engine/compile";
import { buildSystemPrompt, buildWorkSnapshot, wrapWork } from "../src/lib/chat/context";
import { claude, gemini, readSse } from "../src/lib/chat/providers";

const md = readFileSync("content/lop-10/toan/chuong-1-menh-de/01-menh-de.md", "utf8");
const sse = (...events: string[]) => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(events.map((e) => `data: ${e}\n\n`).join(""))); c.close(); } }));
afterEach(() => vi.unstubAllGlobals());

describe("chat context", () => {
  it("prompt hệ thống có tên bài và đề, không có bài làm hay đáp án", async () => {
    const ex = (await compileExercise(md, "a/01.md")).exercise!;
    const q = ex.questions[0];
    const p = buildSystemPrompt(ex);
    expect(p).toContain(ex.title);
    expect(p).toContain(q.options![0].text);
    expect(p).not.toContain("Bài làm hiện tại của người học");
    for (const x of ex.questions) if (x.explain) expect(p).not.toContain(x.explain);
  });
  it("ảnh chụp bài làm: đổi mã phương án thành chữ, đếm câu đã làm, kèm kết quả kiểm tra", async () => {
    const ex = (await compileExercise(md, "a/01.md")).exercise!;
    const [q1] = ex.questions;
    const w = buildWorkSnapshot(ex, { [q1.id]: q1.options![0].id }, { [q1.id]: { status: "wrong" } });
    expect(w.done).toBe(1); expect(w.total).toBe(ex.questions.length);
    expect(w.text).toContain(q1.options![0].text); expect(w.text).toContain("kết quả tự kiểm tra: sai");
    expect(w.text).toContain("(chưa trả lời)");
    expect(wrapWork("hỏi", w.text)).toMatch(/^<bai_lam_hien_tai>[\s\S]*<\/bai_lam_hien_tai>\n\nhỏi$/);
  });
});

describe("providers", () => {
  it("readSse tách sự kiện qua nhiều chunk", async () => {
    const enc = new TextEncoder(); const got: string[] = [];
    const body = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(enc.encode("data: {\"a\"")); c.enqueue(enc.encode(":1}\n\ndata: [DONE]\n\n")); c.close(); } });
    await readSse(body, (d) => got.push(d));
    expect(got).toEqual(['{"a":1}']);
  });
  it("claude: gửi đúng header/body và đọc text_delta", async () => {
    const f = vi.fn(async () => sse('{"type":"content_block_delta","delta":{"type":"text_delta","text":"Xin "}}', '{"type":"content_block_delta","delta":{"type":"text_delta","text":"chào"}}'));
    vi.stubGlobal("fetch", f); let out = "";
    await claude.stream({ apiKey: "k", model: "m", system: "S", messages: [{ role: "user", content: "hi" }], onDelta: (d) => (out += d) });
    expect(out).toBe("Xin chào");
    const [url, init] = f.mock.calls[0] as any;
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect(init.headers["x-api-key"]).toBe("k");
    expect(init.headers["anthropic-dangerous-direct-browser-access"]).toBe("true");
    expect(JSON.parse(init.body)).toMatchObject({ model: "m", system: "S", stream: true, messages: [{ role: "user", content: "hi" }] });
  });
  it("gemini: đổi role assistant→model và đọc parts", async () => {
    const f = vi.fn(async () => sse('{"candidates":[{"content":{"parts":[{"text":"A"},{"text":"B"}]}}]}'));
    vi.stubGlobal("fetch", f); let out = "";
    await gemini.stream({ apiKey: "k", model: "gemini-x", system: "S", messages: [{ role: "user", content: "1" }, { role: "assistant", content: "2" }, { role: "user", content: "3" }], onDelta: (d) => (out += d) });
    expect(out).toBe("AB");
    const [url, init] = f.mock.calls[0] as any;
    expect(url).toContain("models/gemini-x:streamGenerateContent?alt=sse");
    expect(init.headers["x-goog-api-key"]).toBe("k");
    const b = JSON.parse(init.body);
    expect(b.contents.map((c: any) => c.role)).toEqual(["user", "model", "user"]);
    expect(b.systemInstruction.parts[0].text).toBe("S");
  });
  it("báo lỗi thân thiện khi key sai", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"error":{"message":"bad"}}', { status: 401 })));
    await expect(gemini.stream({ apiKey: "k", model: "m", system: "", messages: [], onDelta() {} })).rejects.toThrow(/API key/);
  });
});
