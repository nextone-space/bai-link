import { useEffect, useRef, useState } from "react";
import { PROVIDERS, getProvider } from "../lib/chat/providers";
import { useChatSettings } from "../lib/chat/store";
import { useAiDialog } from "../lib/chat/ui";
import { useAiReady } from "../lib/chat/grader";

function Form({ onDone }: { onDone: () => void }) {
  const s = useChatSettings();
  const p = getProvider(s.provider);
  const [key, setKey] = useState(s.keys[p.id] ?? "");
  const [show, setShow] = useState(false);
  useEffect(() => { setKey(s.keys[p.id] ?? ""); }, [p.id]); // eslint-disable-line
  const name = p.label.split(" ")[0];
  return (
    <form className="chat-set" onSubmit={(e) => { e.preventDefault(); if (key.trim()) { s.setKey(p.id, key); onDone(); } }}>
      <label className="lbl">Nhà cung cấp
        <select className="field" value={p.id} onChange={(e) => s.setProvider(e.target.value as typeof p.id)}>
          {PROVIDERS.map((x) => <option key={x.id} value={x.id} disabled={!x.enabled}>{x.label}</option>)}
        </select>
      </label>
      <label className="lbl">API key
        <span className="row">
          <input className="field mono" type={show ? "text" : "password"} value={key} placeholder={p.keyPlaceholder} autoComplete="off" spellCheck={false} autoFocus={!key}
            onChange={(e) => setKey(e.target.value)} />
          <button type="button" className="btn" onClick={() => setShow(!show)} aria-pressed={show}>{show ? "Ẩn" : "Hiện"}</button>
        </span>
      </label>
      <label className="lbl">Model
        <input className="field mono" list="ai-models" value={s.models[p.id] ?? p.defaultModel} onChange={(e) => s.setModel(p.id, e.target.value)} spellCheck={false} />
        <datalist id="ai-models">{p.models.map((m) => <option key={m} value={m} />)}</datalist>
      </label>
      <label className="chk"><input type="checkbox" checked={s.sendAnswers} onChange={(e) => s.setSendAnswers(e.target.checked)} />Người học: gửi kèm bài làm hiện tại khi hỏi trợ lý</label>
      <details className="chat-guide">
        <summary>Cách lấy API key {name}</summary>
        <ol>{p.keySteps.map((t, i) => <li key={i}>{t}</li>)}</ol>
        <a className="btn" href={p.keyUrl} target="_blank" rel="noreferrer noopener">Mở trang tạo key ↗</a>
      </details>
      <p className="muted small">Key chỉ lưu trong localStorage của trình duyệt này và được gửi thẳng tới {name}; web này không có máy chủ nên không thấy key. Đừng nhập key trên máy dùng chung. Chi phí và hạn mức tính vào tài khoản {name} của chủ key.</p>
      <div className="row">
        <button type="submit" className="btn primary" disabled={!key.trim()}>Lưu</button>
        <button type="button" className="btn" onClick={onDone}>Đóng</button>
        {s.keys[p.id] && <button type="button" className="btn danger-t" onClick={() => { s.setKey(p.id, ""); setKey(""); }}>Xoá key</button>}
      </div>
    </form>
  );
}

/** Hộp thoại cài đặt dùng chung; gắn một lần ở App. */
export function AiSettingsDialog() {
  const { open, hide } = useAiDialog();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) d.showModal(); else if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="ai-dialog" aria-labelledby="ai-dlg-t" onClose={hide} onClick={(e) => { if (e.target === ref.current) hide(); }}>
      {open && <div className="ai-dlg-in">
        <h2 id="ai-dlg-t">Cài đặt AI</h2>
        <p className="muted small">Dùng chung cho trợ lý học tập (người học) và gợi ý chấm bài (giáo viên).</p>
        <Form onDone={hide} />
      </div>}
    </dialog>
  );
}

/** Nút mở hộp thoại, đặt ở thanh đầu trang. */
export function AiSettingsButton() {
  const ready = useAiReady(); const show = useAiDialog((s) => s.show);
  return (
    <button type="button" className="btn ghost ai-btn" onClick={show} title={ready ? "Đã có API key" : "Chưa có API key"}>
      <span className={"ai-dot" + (ready ? " on" : "")} aria-hidden="true" />⚙ Cài đặt AI
    </button>
  );
}
