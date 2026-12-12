import { grade, isBlank } from "../engine/grade";
import type { Exercise, Question } from "../engine/schema";

export interface Finding { level: "warn" | "info"; msg: string }

/** Dựng bộ đáp án đúng từ khai báo đáp án (null nếu câu không tự dựng được). */
export function correctAnswer(q: Question): unknown | null {
  const a = q.answer; if (!a) return null;
  switch (q.type) {
    case "single": return typeof a.correct === "string" ? a.correct : Array.isArray(a.correct) ? a.correct[0] : null;
    case "multi": return a.correct !== undefined ? (Array.isArray(a.correct) ? a.correct : [a.correct]) : null;
    case "text": return a.accept?.length ? a.accept[0] : null;
    case "number": return a.value !== undefined ? String(a.value) : null;
    case "fill": return a.blanks ? Object.fromEntries(Object.entries(a.blanks).map(([k, v]) => [k, v[0]])) : null;
    case "custom": return a.equals !== undefined ? a.equals : null;
    default: return null;
  }
}

export const modelAnswers = (ex: Exercise) =>
  Object.fromEntries(ex.questions.map((q) => [q.id, correctAnswer(q)]).filter(([, v]) => v !== null)) as Record<string, unknown>;

/** Điền thử đáp án đúng rồi chấm: câu chấm tự động nào không ra đủ điểm thì có lỗi khai báo. */
export async function selfTest(ex: Exercise) {
  const answers = modelAnswers(ex);
  const res = await grade(ex, answers);
  const failed: string[] = []; const skipped: string[] = [];
  for (const q of ex.questions) {
    const r = res.per[q.id];
    if (!r.auto) continue;
    if (isBlank(answers[q.id])) skipped.push(q.id);
    else if (r.status !== "correct") failed.push(q.id);
  }
  return { answers, res, failed, skipped };
}

export function lint(ex: Exercise, source: string): Finding[] {
  const out: Finding[] = []; const w = (msg: string) => out.push({ level: "warn", msg }); const i = (msg: string) => out.push({ level: "info", msg });
  const n = (q: Question) => `Câu ${ex.questions.indexOf(q) + 1} (${q.id})`;
  if (!ex.questions.length) w("Bài chưa có câu hỏi nào.");
  if (!ex.description) i("Nên thêm description để người học thấy mô tả ngắn trên thẻ bài.");
  if (!ex.studentFields.length) i("Chưa khai báo studentFields: bài nộp sẽ không có tên người học (ví dụ studentFields: [name, class]).");
  if (ex.timeLimit === undefined) i("Chưa có timeLimit (thời gian gợi ý, phút).");
  const explainable = ex.answerMode === "public" && ex.selfCheck && ex.showAnswers !== "never";
  for (const q of ex.questions) {
    if ((q.type === "single" || q.type === "multi") && (q.options?.length ?? 0) < 2) w(`${n(q)}: trắc nghiệm cần ít nhất 2 phương án.`);
    if (q.type === "multi" && q.answer?.correct && Array.isArray(q.answer.correct) && q.options && q.answer.correct.length === q.options.length) w(`${n(q)}: mọi phương án đều đúng, có thể đề bị nhầm.`);
    if (q.type === "number" && q.answer?.value !== undefined && !Number.isInteger(q.answer.value) && !q.answer.tolerance) i(`${n(q)}: đáp án thập phân nên đặt tolerance (ví dụ 0.01) để chấp nhận làm tròn.`);
    if (q.type === "text" && q.answer?.accept && q.answer.accept.length === 1 && /\s/.test(q.answer.accept[0])) i(`${n(q)}: đáp án nhiều từ, cân nhắc thêm các cách viết khác vào accept hoặc ignoreDiacritics.`);
    if (explainable && ex.format === "md" && q.answer && !q.explain) i(`${n(q)}: chưa có lời giải (:::explain).`);
    if ((q.type === "long" || q.type === "code") && !q.answer?.rubric) i(`${n(q)}: tự luận chưa có rubric, giáo viên sẽ chấm không có tiêu chí.`);
    if (q.points <= 0) w(`${n(q)}: điểm bằng 0.`);
  }
  if (ex.format === "md" && /!\[[^\]]*\]\((?!https?:|\/|data:)[^)]+\)/.test(source)) i("Có ảnh dùng đường dẫn tương đối: sẽ không hiện trong trình kiểm tra này, nhưng hiện bình thường khi đặt file cùng thư mục với ảnh (assets/…) trong content/.");
  if (!ex.selfCheck && ex.questions.some((q) => q.answer)) i("Bài có đáp án nhưng selfCheck: false nên người học không được tự kiểm tra.");
  if (ex.answerMode === "hashed") i("answerMode: hashed — đáp án được băm; không dựng được đáp án mẫu để chấm thử và xem đáp án.");
  return out;
}
