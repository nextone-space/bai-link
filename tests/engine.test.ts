import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { compileExercise } from "../src/engine/compile";
import { decodeSubmission, encodeSubmission } from "../src/engine/codec";
import { grade } from "../src/engine/grade";
import { normalize } from "../src/engine/normalize";

const md = readFileSync("content/lop-10/toan/chuong-1-menh-de/01-menh-de.md", "utf8");
const html = readFileSync("content/lop-10/toan/chuong-1-menh-de/02-tap-hop.html", "utf8");

describe("normalize", () => {
  it("chuẩn hoá khoảng trắng, hoa thường, dấu", () => {
    expect(normalize("  Hà   Nội ")).toBe("hà nội");
    expect(normalize("Hà Nội", { ignoreDiacritics: true })).toBe("ha noi");
  });
});

describe("compile md", () => {
  it("đọc đủ câu hỏi", async () => {
    const r = await compileExercise(md, "a/01.md");
    expect(r.issues).toEqual([]);
    expect(r.exercise!.questions.map((q) => q.type)).toEqual(["single", "multi", "text", "number", "fill", "long"]);
    expect(r.exercise!.questions[0].answer!.correct).toBe("b");
  });
  it("báo lỗi kèm số dòng", async () => {
    const bad = md.replace("- [x] 7 là số nguyên tố.", "- [ ] 7 là số nguyên tố.");
    const r = await compileExercise(bad, "a/01.md");
    expect(r.exercise).toBeUndefined();
    expect(r.issues[0].message).toMatch(/đúng 1 dòng/);
    expect(r.issues[0].line).toBeGreaterThan(5);
  });
  it("fill thừa/thiếu khoá", async () => {
    const r = await compileExercise(md.replace('b2: ["TP.', 'b9: ["TP.'), "a/01.md");
    expect(r.issues.map((i) => i.message).join("|")).toMatch(/{{b2}} không có đáp án/);
  });
});

describe("grade", () => {
  it("chấm các loại câu", async () => {
    const ex = (await compileExercise(md, "a/01.md")).exercise!;
    const r = await grade(ex, { q1: "b", q2: ["a", "b", "c"], q3: "X ≤ 2 ", q4: "1,41", q5: { b1: "ha noi", b2: "Sài Gòn" }, q6: "..." });
    expect(r.per.q1.earned).toBe(1);
    expect(r.per.q2.earned).toBeCloseTo(2 * (2 - 1) / 3); // 2 đúng, 1 sai, tổng 3 đúng
    expect(r.per.q3.status).toBe("correct");
    expect(r.per.q4.status).toBe("correct");
    expect(r.per.q5.earned).toBe(2);
    expect(r.manualIds).toEqual(["q6"]);
  });
  it("hashed cho kết quả như public", async () => {
    const pub = (await compileExercise(md, "a/01.md")).exercise!;
    const hashed = (await compileExercise(md.replace("version: 1", "version: 1\nanswerMode: hashed"), "a/01.md")).exercise!;
    expect(JSON.stringify(hashed)).not.toContain("Sài Gòn");
    expect(hashed.questions[0].answer!.correct).toBeUndefined();
    const ans = { q1: "b", q2: ["a", "b", "d"], q3: "x <= 2", q4: "1.41", q5: { b1: "Hà Nội", b2: "Sài Gòn" } };
    const a = await grade(pub, ans); const b = await grade(hashed, ans);
    for (const k of Object.keys(a.per)) expect(b.per[k].earned).toBeCloseTo(a.per[k].earned);
    expect(a.autoScore).toBeGreaterThan(5);
  });
  it("private tách đáp án ra file key", async () => {
    const r = await compileExercise(md.replace("version: 1", "version: 1\nanswerMode: private").replace("selfCheck: true", "selfCheck: false"), "a/01.md");
    expect(r.exercise!.questions[0].answer).toBeUndefined();
    expect(r.key!.answers.q1.correct).toBe("b");
  });
});

describe("html", () => {
  it("đọc câu hỏi, gỡ lời giải và đáp án khỏi HTML", async () => {
    const r = await compileExercise(html, "a/02.html");
    expect(r.issues).toEqual([]);
    const ex = r.exercise!;
    expect(ex.questions.map((q) => q.type)).toEqual(["single", "multi", "fill", "custom"]);
    expect(ex.html).not.toContain("exercise-answers");
    expect(ex.html).not.toContain("bình phương bằng");
    expect(ex.questions[0].explain).toContain("bình phương");
    const g = await grade(ex, { q1: "b", q2: ["a", "c"], q3: { b1: "{1,2,3}" }, q4: ["A", "B", "C"] });
    expect(g.autoScore).toBe(1 + 2 + 1 + 2);
  });
});

describe("codec", () => {
  it("mã hoá rồi giải mã, phát hiện link cắt cụt", async () => {
    const sub = { v: 1 as const, e: "x", ev: 1, h: "abc", a: { q1: "b", q6: "Vì bình phương…" }, s: { name: "Nguyễn Văn A" } };
    const enc = await encodeSubmission(sub);
    expect((await decodeSubmission("https://x.app/r#" + enc)).sub).toEqual(sub);
    await expect(decodeSubmission(enc.slice(0, -12) + enc.slice(-3))).rejects.toThrow(/thiếu hoặc bị sửa/);
  });
});
