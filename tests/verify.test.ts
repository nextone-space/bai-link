import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { compileExercise } from "../src/engine/compile";
import { withKey } from "../src/engine/grade";
import { lint, selfTest } from "../src/lib/verify";

describe("bài mẫu trong public/samples", () => {
  for (const f of readdirSync("public/samples")) {
    it(`${f} hợp lệ và đáp án mẫu chấm đủ điểm`, async () => {
      const r = await compileExercise(readFileSync("public/samples/" + f, "utf8"), f);
      expect(r.issues).toEqual([]);
      const ex = withKey(r.exercise!, r.key);
      const t = await selfTest(ex);
      expect(t.failed).toEqual([]);
    });
  }
});

describe("lint / selfTest", () => {
  const src = `---\nid: t\nversion: 1\ntitle: "T"\nselfCheck: true\n---\n\n::::question{id=q1 type=number}\nx?\n\n\`\`\`answer\nvalue: 1.5\n\`\`\`\n::::\n\n::::question{id=q2 type=text}\ny?\n\n\`\`\`answer\naccept: ["a b"]\n\`\`\`\n::::\n`;
  it("cảnh báo thiếu tolerance, lời giải, studentFields", async () => {
    const ex = (await compileExercise(src, "t.md")).exercise!;
    const m = lint(ex, src).map((x) => x.msg).join("\n");
    expect(m).toContain("tolerance"); expect(m).toContain("lời giải"); expect(m).toContain("studentFields");
    expect((await selfTest(ex)).failed).toEqual([]);
  });
});
