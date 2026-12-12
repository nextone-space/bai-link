import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { compileExercise } from "../src/engine/compile";
import { buildGradingPrompt, parseSuggestion, suggestScore } from "../src/lib/chat/grader";
import { useChatSettings } from "../src/lib/chat/store";

const md = readFileSync("content/lop-10/toan/chuong-1-menh-de/01-menh-de.md", "utf8");
afterEach(() => vi.unstubAllGlobals());

describe("AI chấm bài", () => {
  it("parseSuggestion: đọc JSON, làm tròn 0.25, kẹp trong thang điểm", () => {
    expect(parseSuggestion('Đây: {"score": 2.9, "comment": "ok"}', 4)).toEqual({ score: 3, comment: "ok" });
    expect(parseSuggestion('{"score":"7","comment":""}', 4).score).toBe(4);
    expect(parseSuggestion('{"score":-1}', 4).score).toBe(0);
    expect(() => parseSuggestion("không có json", 4)).toThrow();
  });
  it("prompt có rubric, điểm tối đa, bài làm", async () => {
    const ex = (await compileExercise(md, "a/01.md")).exercise!;
    const q = ex.questions.find((x) => x.type === "long")!;
    const p = buildGradingPrompt(ex, q, "bài làm abc");
    expect(p).toContain(`Điểm tối đa: ${q.points}`); expect(p).toContain(q.answer!.rubric!.trim()); expect(p).toContain("bài làm abc");
  });
  it("suggestScore: bỏ trống thì 0 điểm không gọi API; có bài thì gọi Claude", async () => {
    const ex = (await compileExercise(md, "a/01.md")).exercise!; const q = ex.questions.find((x) => x.type === "long")!;
    const f = vi.fn(async () => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"{\\"score\\":3,\\"comment\\":\\"tốt\\"}"}}\n\n')); c.close(); } })));
    vi.stubGlobal("fetch", f);
    useChatSettings.setState({ provider: "claude", keys: { claude: "k" } });
    expect((await suggestScore(ex, q, "  ")).score).toBe(0); expect(f).not.toHaveBeenCalled();
    expect(await suggestScore(ex, q, "lập luận đủ")).toEqual({ score: 3, comment: "tốt" });
    expect(f).toHaveBeenCalledTimes(1);
  });
});
