import { useEffect, useRef, useState } from "react";
import type { Exercise } from "../engine/schema";
import { Md } from "./Md";
import { buildSystemPrompt, suggestions } from "../lib/chat/context";
import { PROVIDERS, getProvider, type ChatMsg } from "../lib/chat/providers";
import { loadHistory, saveHistory, useChatSettings } from "../lib/chat/store";

export function ChatSettingsForm({ onDone, forGrading }: { onDone?: () => void; forGrading?: boolean }) {
  const s = useChatSettings();
  const p = getProvider(s.provider);
  const [key, setKey] = useState(s.keys[p.id] ?? "");
  const [show, setShow] = useState(false);
  useEffect(() => { setKey(s.keys[p.id] ?? ""); }, [p.id]); // eslint-disable-line
  return (
    <div className="chat-set">
      <label className="lbl">Nhà cung cấp
        <select className="field" value={p.id} onChange={(e) => s.setProvider(e.target.value as typeof p.id)}>
          {PROVIDERS.map((x) => <option key={x.id} value={x.id} disabled={!x.enabled}>{x.label}</option>)}
        </select>
      </label>
      <label className="lbl">API key
        <span className="row">
          <input className="field mono" type={show ? "text" : "password"} value={key} placeholder={p.keyPlaceholder} autoComplete="off" spellCheck={false}
            onChange={(e) => setKey(e.target.value)} />
          <button type="button" className="btn" onClick={() => setShow(!show)} aria-pressed={show}>{show ? "Ẩn" : "Hiện"}</button>
        </span>
      </label>
      <label className="lbl">Model
        <input className="field mono" list="chat-models" value={s.models[p.id] ?? p.defaultModel} onChange={(e) => s.setModel(p.id, e.target.value)} spellCheck={false} />
        <datalist id="chat-models">{p.models.map((m) => <option key={m} value={m} />)}</datalist>
      </label>
      {!forGrading && <label className="chk"><input type="checkbox" checked={s.sendAnswers} onChange={(e) => s.setSendAnswers(e.target.checked)} />Gửi kèm bài làm hiện tại của em để trợ lý góp ý</label>}
      <div className="row">
        <button type="button" className="btn primary" disabled={!key.trim()} onClick={() => { s.setKey(p.id, key); onDone?.(); }}>Lưu</button>
        {s.keys[p.id] && <button type="button" className="btn danger-t" onClick={() => { s.setKey(p.id, ""); setKey(""); }}>Xoá key</button>}
      </div>
      <details className="chat-guide" open={!s.keys[p.id]}>
        <summary>Cách lấy API key {p.label.split(" ")[0]}</summary>
        <ol>{p.keySteps.map((t, i) => <li key={i}>{t}</li>)}</ol>
        <a className="btn" href={p.keyUrl} target="_blank" rel="noreferrer noopener">Mở trang tạo key ↗</a>
      </details>
      <p className="muted small">Key chỉ lưu trong localStorage của trình duyệt này và được gửi thẳng tới {p.label.split(" ")[0]} — web này không có máy chủ nên không thấy key của em. Đừng nhập key trên máy dùng chung. Mỗi câu hỏi sẽ tính phí/hạn mức vào tài khoản của em.</p>
    </div>
  );
}

export function ChatPanel({ ex, answers, submitted }: { ex: Exercise; answers: Record<string, unknown>; submitted: boolean }) {
  const s = useChatSettings();
  const p = getProvider(s.provider);
  const apiKey = s.keys[p.id];
  const model = s.models[p.id] || p.defaultModel;
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const [msgs, setMsgs] = useState<ChatMsg[]>(() => loadHistory(ex.id, ex.version));
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { if (!busy) saveHistory(ex.id, ex.version, msgs); }, [msgs, busy, ex.id, ex.version]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, open, settings]);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [open]);

  const send = async (text: string) => {
    text = text.trim();
    if (!text || busy) return;
    if (!apiKey) { setSettings(true); return; }
    const history: ChatMsg[] = [...msgs, { role: "user", content: text }];
    setMsgs([...history, { role: "assistant", content: "" }]); setInput(""); setErr(""); setBusy(true);
    const ctl = new AbortController(); abort.current = ctl;
    let got = "";
    try {
      await p.stream({
        apiKey, model, signal: ctl.signal, messages: history,
        system: buildSystemPrompt(ex, { answers: s.sendAnswers ? answers : null, submitted }),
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
  const showSettings = settings || !apiKey;
  return (
    <aside className="chat" role="dialog" aria-label="Trợ lý học tập">
      <div className="chat-h">
        <div className="grow"><b>Trợ lý học tập</b><div className="small muted chat-ctx" title={ex.title}>Đang xem: {ex.title}</div></div>
        {!showSettings && msgs.length > 0 && <button type="button" className="btn ghost" disabled={busy} onClick={() => { if (confirm("Xoá toàn bộ cuộc trò chuyện của bài này?")) setMsgs([]); }}>Xoá</button>}
        <button type="button" className="btn ghost" onClick={() => setSettings(!showSettings || !apiKey)} aria-label="Cài đặt" aria-pressed={showSettings}>⚙</button>
        <button type="button" className="btn ghost" onClick={() => setOpen(false)} aria-label="Đóng">✕</button>
      </div>
      {showSettings ? (
        <div className="chat-body">
          {!apiKey && <div className="msg info">Nhập API key để bắt đầu. Trợ lý sẽ biết em đang mở bài “{ex.title}”.</div>}
          <ChatSettingsForm onDone={() => setSettings(false)} />
        </div>
      ) : (
        <>
          <div className="chat-body" aria-live="polite">
            {!msgs.length && (
              <div className="chat-empty">
                <p className="muted">Hỏi về kiến thức liên quan tới bài “{ex.title}”. Trợ lý sẽ gợi ý chứ không làm hộ bài.</p>
                {suggestions(ex).map((t) => <button key={t} type="button" className="chip chat-sug" onClick={() => send(t)}>{t}</button>)}
              </div>
            )}
            {msgs.map((m, i) => m.role === "user"
              ? <div key={i} className="cm user">{m.content}</div>
              : <div key={i} className="cm bot">{m.content ? <Md text={m.content} /> : <span className="muted">Đang nghĩ…</span>}</div>)}
            {err && <div className="msg error" style={{ whiteSpace: "pre-wrap" }}>{err}</div>}
            <div ref={end} />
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
