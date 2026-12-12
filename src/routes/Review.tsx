import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Header, Msg, TeacherNav } from "../components/Shell";
import { QuestionCard } from "../components/Question";
import { HtmlExercise } from "../components/HtmlExercise";
import { fmtScore } from "../engine/grade";
import { baseDir } from "../lib/content";
import { reviewSubmission, type Reviewed } from "../lib/review";
import { useTeacher } from "../lib/teacher";
import { KeyLoader } from "./Keys";
import { AiConfigPanel, SuggestBox, isSug, type SugState } from "../components/AiGrade";
import { pool, suggestScore, useAiReady } from "../lib/chat/grader";

const NONE: Record<string, number> = {};
const fmtTime = (s?: number) => (s ? new Date(s * 1000).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }) : "—");
const fmtDur = (a?: number, b?: number) => (a && b && b >= a ? `${Math.max(1, Math.round((b - a) / 60))} phút` : "—");

export default function Review() {
  const { hash } = useLocation(); const nav = useNavigate();
  const keys = useTeacher((s) => s.keys);
  const [input, setInput] = useState("");
  const [r, setR] = useState<Reviewed | null>(null); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const keyCount = Object.keys(keys).length;

  useEffect(() => {
    setR(null); setErr("");
    if (!hash) return;
    setBusy(true);
    reviewSubmission(hash, keys).then(setR, (e) => setErr(e.message)).finally(() => setBusy(false));
  }, [hash, keyCount]); // eslint-disable-line

  return (
    <div className="page">
      <Header teacher><TeacherNav /></Header>
      <main className="main">
        {!hash && (
          <section className="panel narrow-p">
            <h1>Mở một bài nộp</h1>
            <p className="muted">Dán link nộp bài hoặc mã bài làm (phần sau dấu #) của học sinh.</p>
            <textarea className="field area mono" rows={4} aria-label="Link hoặc mã bài làm" value={input} onChange={(e) => setInput(e.target.value)} placeholder="https://…/r#v1.eJyr…" />
            <div className="row"><button type="button" className="btn primary" disabled={!input.trim()} onClick={() => { const t = input.trim(); const i = t.indexOf("#"); nav({ pathname: "/r", hash: i >= 0 ? t.slice(i) : "#" + t }); }}>Mở bài nộp</button>
              <button type="button" className="btn ghost" onClick={() => nav("/grade")}>Có nhiều link? Chấm hàng loạt</button></div>
          </section>
        )}
        {busy && <p className="muted">Đang giải mã và chấm…</p>}
        {err && <Msg kind="error">{err}</Msg>}
        {r && <ReviewView r={r} />}
      </main>
    </div>
  );
}

function ReviewView({ r }: { r: Reviewed }) {
  const { ex, sub, res, check } = r;
  const manual = useTeacher((s) => s.manual[check]) ?? NONE; const setManual = useTeacher((s) => s.setManual);
  const manualSum = res.manualIds.reduce((s, id) => s + (manual[id] ?? 0), 0);
  const graded = res.manualIds.filter((id) => manual[id] !== undefined).length;
  const dir = baseDir(ex.path);
  const idx = (id: string) => ex.questions.findIndex((q) => q.id === id) + 1;
  const shuffle = !!sub.o;
  const ai = useAiReady();
  const [sug, setSug] = useState<Record<string, SugState>>({});
  const askAi = async (qid: string) => {
    const q = ex.questions.find((x) => x.id === qid)!;
    setSug((m) => ({ ...m, [qid]: "loading" }));
    try { const r = await suggestScore(ex, q, sub.a[qid]); setSug((m) => ({ ...m, [qid]: r })); }
    catch (e) { setSug((m) => ({ ...m, [qid]: { error: (e as Error).message } })); }
  };
  const todo = res.manualIds.filter((id) => manual[id] === undefined);
  const askAll = () => pool(todo, 3, askAi);
  const usable = res.manualIds.filter((id) => isSug(sug[id]) && manual[id] === undefined);
  const useAll = () => usable.forEach((id) => setManual(check, id, (sug[id] as { score: number }).score));
  const aiBlock = (qid: string, max: number) => (
    <div>
      <button type="button" className="btn" disabled={!ai || sug[qid] === "loading"} title={ai ? undefined : "Nhập API key ở mục Cài đặt AI phía trên"} onClick={() => askAi(qid)}>✨ Gợi ý chấm bằng AI</button>
      <SuggestBox s={sug[qid]} max={max} onUse={isSug(sug[qid]) ? () => setManual(check, qid, (sug[qid] as { score: number }).score) : undefined} />
    </div>
  );

  const teacherInput = (qid: string, max: number) => (
    <label className="manual">Điểm chấm tay (tối đa {fmtScore(max)})
      <input className="field sm" type="text" inputMode="decimal" placeholder="Chấm" value={manual[qid] !== undefined ? String(manual[qid]).replace(".", ",") : ""}
        onChange={(e) => { const t = e.target.value.trim().replace(",", "."); if (t === "") return setManual(check, qid, null); const n = Number(t); if (Number.isFinite(n)) setManual(check, qid, Math.min(Math.max(n, 0), max)); }} />
    </label>
  );

  return (
    <>
      <div className="titlebar">
        <div>
          <h1>{ex.title}</h1>
          <p className="muted">Phiên bản {sub.ev} · {fmtScore(res.autoMax + res.manualMax)} điểm{res.manualMax ? `, trong đó ${fmtScore(res.manualMax)} điểm chấm tay` : ""}</p>
        </div>
        <div className="stats">
          <button type="button" className="btn no-print" onClick={() => window.print()} title="Chọn “Lưu thành PDF” để xuất PDF">In / Xuất PDF</button>
          <div className="stat"><b>{fmtScore(res.autoScore + manualSum)}</b><span>Tổng điểm{graded < res.manualIds.length ? ` (còn ${res.manualIds.length - graded} câu chưa chấm)` : ""}</span></div>
        </div>
      </div>
      {r.versionMismatch && <Msg kind="warn"><b>Bài đã được sửa sau khi học sinh nộp (v{sub.ev} → v{ex.version}) và không có bản lưu trữ.</b> Đang chấm theo bản hiện tại; những câu đã đổi hoặc không còn có thể sai điểm.</Msg>}
      {r.archived && <Msg kind="info">Đang chấm theo bản lưu trữ v{ex.version}, đúng phiên bản học sinh đã làm.</Msg>}
      {r.hashChanged && <Msg kind="warn">Nội dung bài đã đổi so với lúc học sinh làm (hash {sub.h} → {ex.hash}) nhưng version vẫn giữ nguyên.</Msg>}
      {r.needsKey && <Msg kind="warn"><b>Bài này dùng đáp án riêng (answerMode: private).</b> Nạp file answer-keys/{ex.id}@v{ex.version}.json để chấm tự động.<KeyLoader /></Msg>}
      {res.manualIds.length > 0 && <>
        <AiConfigPanel />
        <div className="row wrap-r">
          <button type="button" className="btn" disabled={!ai || !todo.length} onClick={askAll}>✨ AI gợi ý cho {todo.length} câu chưa chấm</button>
          <button type="button" className="btn" disabled={!usable.length} onClick={useAll}>Dùng {usable.length} điểm gợi ý</button>
          <span className="muted small">AI chỉ là gợi ý — hãy xem lại trước khi dùng.</span>
        </div>
      </>}
      <section className="panel grid4">
        {Object.entries(sub.s ?? {}).map(([k, v]) => <div key={k}><span className="muted">{{ name: "Học sinh", class: "Lớp" }[k] ?? k}</span><b>{v}</b></div>)}
        <div><span className="muted">Mở bài</span><b>{fmtTime(sub.t0)}</b></div>
        <div><span className="muted">Nộp lúc</span><b>{fmtTime(sub.t1)}</b></div>
        <div><span className="muted">Thời gian làm</span><b>{fmtDur(sub.t0, sub.t1)}</b></div>
        <div><span className="muted">Số lần tự kiểm tra</span><b>{sub.c ?? 0}</b></div>
        <div><span className="muted">Điểm tự động</span><b>{fmtScore(res.autoScore)}/{fmtScore(res.autoMax)}</b></div>
      </section>
      <p className="muted small">Thời điểm, số lần kiểm tra và tên do máy học sinh tạo ra nên chỉ để tham khảo.</p>
      {ex.format === "md" ? ex.blocks.filter((b) => b.kind === "q").map((b) => {
        const q = ex.questions.find((x) => x.id === (b as { id: string }).id)!; const rr = res.per[q.id];
        return <QuestionCard key={q.id} ex={ex} q={q} index={idx(q.id)} value={sub.a[q.id]} readOnly result={rr} showExplain showCorrect dir={dir} order={shuffle ? sub.o?.[q.id] : undefined}
          teacher={!rr.auto ? <>{teacherInput(q.id, q.points)}{aiBlock(q.id, q.points)}</> : undefined} />;
      }) : (
        <>
          <HtmlExercise ex={ex} answers={sub.a as Record<string, unknown>} locked result={res} showExplain />
          {res.manualIds.map((id) => { const q = ex.questions.find((x) => x.id === id)!; return <section key={id} className="panel"><b>Câu {idx(id)} ({q.type})</b>{q.answer?.rubric && <pre className="rubric-pre">{q.answer.rubric}</pre>}{teacherInput(id, q.points)}{aiBlock(id, q.points)}</section>; })}
        </>
      )}
    </>
  );
}
