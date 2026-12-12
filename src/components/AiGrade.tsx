import { ChatSettingsForm } from "./ChatPanel";
import { useAiReady, type Suggestion } from "../lib/chat/grader";
import { fmtScore } from "../engine/grade";

export type SugState = Suggestion | { error: string } | "loading";
export const isSug = (s: SugState | undefined): s is Suggestion => !!s && typeof s === "object" && "score" in s;

export function AiConfigPanel() {
  const ready = useAiReady();
  return (
    <details className="panel ai-panel" open={!ready}>
      <summary><b>Cài đặt AI hỗ trợ chấm bài</b> <span className={"pill " + (ready ? "green" : "amber")}>{ready ? "Đã có API key" : "Chưa có API key"}</span></summary>
      <p className="muted small">AI chỉ <b>đề xuất</b> điểm và nhận xét cho câu tự luận/code; thầy/cô xem và quyết định. Chỉ nội dung đề, rubric và bài làm được gửi đi (không kèm tên học sinh), bằng API key của thầy/cô tới nhà cung cấp đã chọn. Key dùng chung với khung chat và lưu ở trình duyệt này.</p>
      <ChatSettingsForm forGrading />
    </details>
  );
}

export function SuggestBox({ s, max, onUse }: { s: SugState | undefined; max: number; onUse?: () => void }) {
  if (!s) return null;
  if (s === "loading") return <div className="ai-box muted" role="status">AI đang chấm…</div>;
  if ("error" in s) return <div className="ai-box err" role="alert">{s.error}</div>;
  return (
    <div className="ai-box">
      <div className="row"><b>AI đề xuất: {fmtScore(s.score)}/{fmtScore(max)}</b>{onUse && <button type="button" className="btn" onClick={onUse}>Dùng điểm này</button>}</div>
      {s.comment && <div className="muted">{s.comment}</div>}
    </div>
  );
}
