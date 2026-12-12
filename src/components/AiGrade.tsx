import { useAiDialog } from "../lib/chat/ui";
import { useAiReady, type Suggestion } from "../lib/chat/grader";
import { fmtScore } from "../engine/grade";

export type SugState = Suggestion | { error: string } | "loading";
export const isSug = (s: SugState | undefined): s is Suggestion => !!s && typeof s === "object" && "score" in s;

export function AiConfigPanel() {
  const ready = useAiReady(); const show = useAiDialog((s) => s.show);
  if (ready) return null;
  return <div className="msg info row wrap-r">Để dùng AI gợi ý chấm bài, hãy nhập API key. <button type="button" className="btn primary" onClick={show}>Mở Cài đặt AI</button></div>;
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
