import fs from "node:fs";
import path from "node:path";
import { CONTENT, loadContent } from "./content-lib";

const arg = process.argv[2];
if (!arg) { console.error("Dùng: npm run new -- lop-10/toan/chuong-2/03-ham-bac-hai.md"); process.exit(1); }
const rel = arg.replace(/^content\//, "");
if (!/^[a-z0-9][a-z0-9/._-]*\.(md|html)$/.test(rel)) { console.error("Tên file chỉ dùng chữ thường không dấu, số, gạch ngang; đuôi .md hoặc .html"); process.exit(1); }
const file = path.join(CONTENT, rel);
if (fs.existsSync(file)) { console.error("File đã tồn tại: " + rel); process.exit(1); }
const L = await loadContent();
const used = new Set(L.exercises.map((e) => e.id));
let id = rel.replace(/\.(md|html)$/, "").replace(/\//g, "-"), n = 2; const base = id;
while (used.has(id)) id = `${base}-${n++}`;
const title = path.basename(rel).replace(/\.(md|html)$/, "").replace(/^\d+-/, "").replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
const md = `---
id: ${id}
version: 1
title: "${title}"
selfCheck: true
showAnswers: after-check
studentFields: [name, class]
---

# ${title}

Đọc kỹ đề, làm hết các câu rồi bấm **Nộp bài**.

::::question{id=q1 type=single points=1}
Câu hỏi trắc nghiệm một đáp án?

- [ ] Phương án sai
- [x] Phương án đúng

:::explain
Giải thích ngắn.
:::
::::
`;
const html = `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><title>${title}</title>
<script type="application/json" id="exercise-meta">
{ "id": "${id}", "version": 1, "title": "${title}", "selfCheck": true, "studentFields": ["name", "class"] }
</script>
<script type="application/json" id="exercise-answers">
{ "q1": { "correct": "b" } }
</script>
</head><body>
<section data-question="q1" data-type="single" data-points="1">
  <p>Câu hỏi trắc nghiệm một đáp án?</p>
  <label><input type="radio" name="q1" value="a"> Phương án sai</label>
  <label><input type="radio" name="q1" value="b"> Phương án đúng</label>
  <div data-explain>Giải thích ngắn.</div>
</section>
</body></html>
`;
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, rel.endsWith(".html") ? html : md);
console.log(`Đã tạo content/${rel} (id: ${id})`);
