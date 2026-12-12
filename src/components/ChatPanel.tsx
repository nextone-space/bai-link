import { useEffect, useMemo, useRef, useState } from "react";
import type { Exercise } from "../engine/schema";
import { Md } from "./Md";
import { buildSystemPrompt, buildWorkSnapshot, suggestions, wrapWork } from "../lib/chat/context";
import { getProvider, type ChatMsg } from "../lib/chat/providers";
import { loadHistory, saveHistory, useChatSettings } from "../lib/chat/store";
import { useAiDialog } from "../lib/chat/ui";

export function ChatPanel({ ex, answers, submitted, results }: { ex: Exercise; answers: Record<string, unknown>; submitted: boolean; results?: Record<string, { status: string }> | null }) {
  const s = useChatSettings();
  const p = getProvider(s.provider);
  const apiKey = s.keys[p.id];
  const model = s.models[p.id] || p.defaultModel;
  const [open, setOpen] = useState(false);
  const work = useMemo(() => buildWorkSnapshot(ex, answers, results), [ex, answers, results]);
  const share = s.sendAnswers; const [peek, setPeek] = useState(false);
  const showSettings = useAiDialog((x) => x.show);
  const [msgs, setMsgs] = useState<ChatMsg[]>(() => loadHistory(ex.id, ex.version));
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { if (!busy) saveHistory(ex.id, ex.version, msgs); }, [msgs, busy, ex.id, ex.version]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, open]);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) setOpen(false); };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [open]);

  const send = async (text: string) => {
    text = text.trim();
    if (!text || busy) return;
    if (!apiKey) { showSettings(); return; }
    const history: ChatMsg[] = [...msgs, { role: "user", content: text }];
    setMsgs([...history, { role: "assistant", content: "" }]); setInput(""); setErr(""); setBusy(true);
    const ctl = new AbortController(); abort.current = ctl;
    let got = "";
    try {
      await p.stream({
        apiKey, model, signal: ctl.signal,
        // bài làm mới nhất chỉ đính vào tin cuối; lịch sử lưu lại vẫn là câu hỏi gốc
        messages: share ? history.map((m, i) => (i === history.length - 1 ? { ...m, content: wrapWork(m.content, work.text) } : m)) : history,
        system: buildSystemPrompt(ex, { submitted }),
        onDelta: (d) => { got += d; setMsgs([...history, { role: "assistant", content: got }]); },
      });
      if (!got) throw new Error("Trợ lý không trả về nội dung nào. Thử hỏi lại hoặc đổi model.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setErr((e as Error).message);
      if (!got) setMsgs(history.slice(0, -1)), setInput(text); // bỏ câu hỏi lỗi để người học gửi lại
    } finally { setBusy(false); abort.current = null; }
  };

  if (!open) return (
    <button type="button" className="chat-fab" onClick={() => setOpen(true)} aria-label="Mở trợ lý học tập">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
      Hỏi trợ lý
    </button>
  );
  return (
    <aside className="chat" role="dialog" aria-label="Trợ lý học tập">
      <div className="chat-h">
        <div className="grow"><b>Trợ lý học tập</b><div className="small muted chat-ctx" title={ex.title}>Đang xem: {ex.title}</div></div>
        {apiKey && msgs.length > 0 && <button type="button" className="btn ghost" disabled={busy} onClick={() => { if (confirm("Xoá toàn bộ cuộc trò chuyện của bài này?")) setMsgs([]); }}>Xoá</button>}
        <button type="button" className="btn ghost" onClick={showSettings} aria-label="Cài đặt AI">⚙</button>
        <button type="button" className="btn ghost" onClick={() => setOpen(false)} aria-label="Đóng">✕</button>
      </div>
      {!apiKey ? (
        <div className="chat-body">
          <div className="msg info">Nhập API key để bắt đầu. Trợ lý sẽ biết em đang mở bài “{ex.title}”.</div>
          <button type="button" className="btn primary" onClick={showSettings}>Mở Cài đặt AI</button>
        </div>
      ) : (
        <>
          <div className="chat-body" aria-live="polite">
            {!msgs.length && (
              <div className="chat-empty">
                <p className="muted">Hỏi về kiến thức liên quan tới bài “{ex.title}”. Trợ lý sẽ gợi ý chứ không làm hộ bài.</p>
                {suggestions(ex, { work: share && work.done > 0, wrong: Object.values(results ?? {}).filter((r) => r.status === "wrong" || r.status === "partial").length }).map((t) => <button key={t} type="button" className="chip chat-sug" onClick={() => send(t)}>{t}</button>)}
              </div>
            )}
            {msgs.map((m, i) => m.role === "user"
              ? <div key={i} className="cm user">{m.content}</div>
              : <div key={i} className="cm bot">{m.content ? <Md text={m.content} /> : <span className="muted">Đang nghĩ…</span>}</div>)}
            {err && <div className="msg error" style={{ whiteSpace: "pre-wrap" }}>{err}</div>}
            <div ref={end} />
          </div>
          <div className="chat-work">
            <button type="button" className={"chip chat-share" + (share ? " on" : "")} aria-pressed={share} onClick={() => s.setSendAnswers(!share)}
              title="Khi bật, bài làm hiện tại của em được gửi kèm mỗi câu hỏi để trợ lý đọc được">
              📎 {share ? "Đang kèm bài làm" : "Kèm bài làm"} · {work.done}/{work.total} câu
            </button>
            {share && <button type="button" className="linkbtn small" onClick={() => setPeek(!peek)} aria-expanded={peek}>{peek ? "Ẩn" : "Xem nội dung gửi"}</button>}
            {share && peek && <pre className="chat-peek">{work.text}</pre>}
          </div>
          <form className="chat-in" onSubmit={(e) => { e.preventDefault(); void send(input); }}>
            <textarea className="field area" rows={2} value={input} placeholder="Nhập câu hỏi… (Enter để gửi, Shift+Enter xuống dòng)" aria-label="Câu hỏi"
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(input); } }} />
            {busy
              ? <button type="button" className="btn" onClick={() => abort.current?.abort()}>Dừng</button>
              : <button type="submit" className="btn primary" disabled={!input.trim()}>Gửi</button>}
          </form>
        </>
      )}
    </aside>
  );
}
