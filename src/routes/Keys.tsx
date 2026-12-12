import { useState } from "react";
import { Header, Msg, TeacherNav } from "../components/Shell";
import type { AnswerKey } from "../engine/compile";
import { keyId, useTeacher } from "../lib/teacher";

export function KeyLoader() {
  const addKey = useTeacher((s) => s.addKey); const [msg, setMsg] = useState("");
  return (
    <div className="keyload">
      <input type="file" accept="application/json,.json" multiple aria-label="Chọn file đáp án" onChange={async (e) => {
        let n = 0;
        for (const f of Array.from(e.target.files ?? [])) {
          try { const k = JSON.parse(await f.text()) as AnswerKey; if (k.id && k.version && k.answers) { addKey(k); n++; } } catch { /* bỏ qua */ }
        }
        setMsg(n ? `Đã nạp ${n} file đáp án.` : "Không có file hợp lệ."); e.target.value = "";
      }} />
      {msg && <span role="status"> {msg}</span>}
    </div>
  );
}

export default function Keys() {
  const keys = useTeacher((s) => s.keys);
  const list = Object.values(keys);
  return (
    <div className="page"><Header teacher><TeacherNav /></Header>
      <main className="main">
        <h1>File đáp án riêng</h1>
        <p className="muted">Bài khai báo <code>answerMode: private</code> không có đáp án trong bản deploy. Khi build, đáp án được ghi vào thư mục <code>answer-keys/</code> trên máy bạn. Nạp một lần ở đây; file được giữ trong localStorage của trình duyệt này.</p>
        <section className="panel"><KeyLoader /></section>
        {list.length ? <section className="panel"><h2>Đã nạp</h2><ul>{list.map((k) => <li key={keyId(k.id, k.version)}><code>{keyId(k.id, k.version)}</code> · {Object.keys(k.answers).length} câu</li>)}</ul></section> : <Msg kind="info">Chưa nạp file nào.</Msg>}
      </main>
    </div>
  );
}
