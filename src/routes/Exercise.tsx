import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Crumbs, Header, Msg } from "../components/Shell";
import { QuestionCard } from "../components/Question";
import { HtmlExercise } from "../components/HtmlExercise";
import { SubmitPanel } from "../components/SubmitPanel";
import { encodeSubmission } from "../engine/codec";
import { fmtScore, grade, isBlank, type GradeResult } from "../engine/grade";
import { Md } from "../components/Md";
import { ChatPanel } from "../components/ChatPanel";
import type { Exercise, Submission } from "../engine/schema";
import { attemptStatus, useAttempt } from "../lib/attempt";
import { baseDir, loadExercise, parentPath, useAsync, useManifest, findFolder } from "../lib/content";

const FIELD_LABEL: Record<string, string> = { name: "Họ và tên", class: "Lớp", id: "Mã số", email: "Email", school: "Trường", group: "Nhóm" };
const fieldLabel = (k: string) => FIELD_LABEL[k] ?? k;
const fmtTime = (s: number) => new Date(s * 1000).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });

export default function ExercisePage() {
  const path = useParams()["*"] ?? "";
  const { data: ex, loading, error } = useAsync(() => loadExercise(path), [path]);
  const { data: man } = useManifest();
  const folder = man ? findFolder(man.tree, parentPath(path)) : null;
  if (loading) return <div className="page"><Header /><main className="main"><p className="muted">Đang tải bài…</p></main></div>;
  if (error || !ex) return (
    <div className="page"><Header /><main className="main">
      {error?.body?.errors
        ? <Msg kind="error"><b>Bài có lỗi:</b>{error.body.errors.map((i: any, k: number) => <div key={k}>dòng {i.line}: {i.message}</div>)}</Msg>
        : <Msg kind="error">Không mở được bài “{path}”. <Link to="/">Về danh sách</Link></Msg>}
    </main></div>
  );
  return <Work key={ex.id + ex.version} ex={ex} folder={folder} />;
}

function Work({ ex, folder }: { ex: Exercise; folder: ReturnType<typeof findFolder> }) {
  const { att, savedAt, setAnswer, setStudent, addCheck, markSubmitted, reset } = useAttempt(ex);
  const nav = useNavigate();
  const [res, setRes] = useState<GradeResult | null>(null);
  const [checked, setChecked] = useState(false);
  const [view, setView] = useState<"work" | "submitted">(att.sub ? "submitted" : "work");
  const [err, setErr] = useState("");
  const submitted = !!att.sub;
  const canCheck = ex.selfCheck && ex.questions.some((q) => q.answer);
  const dir = baseDir(ex.path);
  const siblings = folder?.children.filter((c) => c.type === "exercise") ?? [];
  const overLimit = ex.maxChecks > 0 && att.c >= ex.maxChecks;
  const showExplain = canCheck && ex.showAnswers !== "never" && (ex.showAnswers === "after-check" ? checked || submitted : submitted);
  const showCorrect = showExplain;

  const runGrade = useCallback(async (a = att.a) => setRes(await grade(ex, a)), [ex, att.a]);
  // sau khi nộp: chấm lại để hiện kết quả (nếu cho phép)
  useEffect(() => { if (submitted && canCheck) void runGrade(); }, [submitted]); // eslint-disable-line
  useEffect(() => { if (checked && !submitted) void runGrade(att.a); }, [att.a]); // eslint-disable-line
  useEffect(() => { document.title = ex.title + " · Bài tập"; }, [ex.title]);

  const check = async () => { if (overLimit) return; addCheck(); setChecked(true); await runGrade(); };
  const onAnswer = useCallback((qid: string, v: unknown) => { setAnswer(qid, v); }, [setAnswer]);

  const submit = async () => {
    const missing = ex.studentFields.filter((k) => !att.s[k]?.trim());
    if (missing.length) { setErr(`Hãy nhập ${missing.map(fieldLabel).join(", ").toLowerCase()} trước khi nộp.`); document.getElementById("student")?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    const unanswered = ex.questions.filter((q) => isBlank(att.a[q.id])).length;
    if (unanswered && !confirm(`Còn ${unanswered} câu chưa trả lời. Vẫn nộp bài?`)) return;
    setErr("");
    const a = Object.fromEntries(Object.entries(att.a).filter(([k, v]) => ex.questions.some((q) => q.id === k) && !isBlank(v)));
    const sub: Submission = {
      v: 1, e: ex.id, p: ex.path, ev: ex.version, h: ex.hash,
      s: ex.studentFields.length ? Object.fromEntries(ex.studentFields.map((k) => [k, att.s[k].trim()])) : undefined,
      t0: att.t0, t1: Math.floor(Date.now() / 1000), c: att.c || undefined, a, o: att.o,
    };
    const payload = await encodeSubmission(sub);
    markSubmitted({ t1: sub.t1!, payload });
    setView("submitted"); window.scrollTo(0, 0);
  };

  const answeredCount = ex.questions.filter((q) => !isBlank(att.a[q.id])).length;
  const idx = (id: string) => ex.questions.findIndex((q) => q.id === id) + 1;
  const common = (q: Exercise["questions"][number]) => ({
    ex, q, index: idx(q.id), value: att.a[q.id], onChange: (v: unknown) => onAnswer(q.id, v), readOnly: submitted,
    result: checked || submitted ? res?.per[q.id] : undefined, showExplain, showCorrect, order: att.o?.[q.id], dir,
  });

  const header = (
    <Header>
      <Crumbs path={parentPath(ex.path)} last={ex.title} />
      {view === "work" && !submitted && <div className="saved" role="status">{savedAt ? `✓ Đã lưu tự động lúc ${savedAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}` : "Tự lưu khi em làm bài"}</div>}
      {submitted ? <span className="pill gray">Đã nộp, bài đã khoá</span> : <button type="button" className="btn primary" onClick={submit}>Nộp bài</button>}
    </Header>
  );

  const chat = <ChatPanel ex={ex} answers={att.a} submitted={submitted} />;
  if (view === "submitted" && att.sub) {
    const link = res;
    return (
      <div className="page">{header}
        <main className="main narrow">
          <div className="done-head">
            <div className="done-ic" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg></div>
            <div><h1>Bài đã sẵn sàng để gửi</h1><p className="muted">Gửi link bên dưới cho giáo viên. Link chứa toàn bộ bài làm của em.</p></div>
          </div>
          <SubmitPanel payload={att.sub.payload} submitTo={ex.submitTo} title={ex.title} />
          <section className="panel">
            <h2>Tóm tắt bài nộp</h2>
            <div className="grid4">
              {ex.studentFields.length > 0 && <div><span className="muted">Người học</span><b>{ex.studentFields.map((k) => att.s[k]).filter(Boolean).join(" · ")}</b></div>}
              <div><span className="muted">Đã trả lời</span><b>{answeredCount}/{ex.questions.length} câu</b></div>
              {link && canCheck && <div><span className="muted">Điểm tự kiểm tra</span><b>{fmtScore(link.autoScore)}/{fmtScore(link.autoMax)} điểm tự động</b></div>}
              <div><span className="muted">Nộp lúc</span><b>{fmtTime(att.sub.t1)}</b></div>
            </div>
            <p className="muted">Điểm chính thức do giáo viên tính lại khi mở link.{ex.questions.some((q) => q.type === "long" || q.type === "code") ? " Câu tự luận sẽ được giáo viên chấm tay." : ""}</p>
          </section>
          <div className="actions">
            <button type="button" className="btn" onClick={() => setView("work")}>Xem lại bài làm</button>
            <Link to={"/f/" + parentPath(ex.path)} className="btn ghost">Về danh sách bài</Link>
            <button type="button" className="btn danger-t" onClick={() => { if (confirm("Xoá bài đã làm và link đã tạo để làm lại từ đầu?")) { reset(); nav(0); } }}>Làm lại từ đầu</button>
          </div>
        </main>
        {chat}
      </div>
    );
  }

  return (
    <div className="page">{header}
      <div className="body">
        <aside className="side" aria-label="Các bài trong chương">
          <div className="side-h">{folder?.title ?? "Danh sách bài"}</div>
          {siblings.map((s) => {
            if (s.type !== "exercise") return null;
            const st = attemptStatus(s.id, s.version, s.questions); const cur = s.id === ex.id;
            return (
              <Link key={s.id} to={"/ex/" + s.path} className={"side-i ex" + (cur ? " cur" : "")} aria-current={cur ? "page" : undefined}>
                <span className={"dot " + (st.state === "done" ? "done" : cur ? "cur" : "")} aria-hidden="true" />
                <span className="grow">{s.title}</span>
                {st.state === "done" ? <small className="green-t">Đã nộp</small> : cur ? <small>Đang làm</small> : null}
              </Link>
            );
          })}
          <div className="side-note">Bài làm được lưu trên trình duyệt này. Tải lại trang không mất bài.</div>
        </aside>
        <main className="main">
          <div className="title-block">
            <h1>{ex.title}</h1>
            <div className="chips">
              <span className="chip">{ex.questions.length} câu · {fmtScore(ex.questions.reduce((s, q) => s + q.points, 0))} điểm</span>
              <span className="chip">Phiên bản {ex.version}</span>
              {canCheck && <span className="chip green">Có tự kiểm tra{ex.maxChecks ? ` (tối đa ${ex.maxChecks} lần)` : ""}</span>}
              {canCheck && ex.showAnswers !== "never" && <span className="chip">Lời giải hiện {ex.showAnswers === "after-check" ? "sau khi kiểm tra" : "sau khi nộp bài"}</span>}
              {ex.timeLimit && <span className="chip">Gợi ý {ex.timeLimit} phút</span>}
              {ex.dueDate && <span className="chip amber">Hạn {ex.dueDate}</span>}
            </div>
          </div>
          {err && <Msg kind="error">{err}</Msg>}
          {ex.studentFields.length > 0 && (
            <section id="student" className="panel row wrap" aria-label="Thông tin người học">
              {ex.studentFields.map((k, i) => (
                <label key={k} className="lbl" style={{ flex: i === 0 ? 2 : 1 }}>{fieldLabel(k)}
                  <input className="field" type="text" value={att.s[k] ?? ""} readOnly={submitted} autoComplete={k === "name" ? "name" : "off"} onChange={(e) => setStudent(k, e.target.value)} />
                </label>
              ))}
            </section>
          )}
          {ex.format === "md" ? (
            ex.blocks.map((b, i) => b.kind === "md"
              ? <Md key={i} text={b.text} dir={dir} />
              : <QuestionCard key={b.id} {...common(ex.questions.find((q) => q.id === b.id)!)} />)
          ) : (
            <HtmlExercise ex={ex} answers={att.a} onChange={onAnswer} locked={submitted} result={checked || submitted ? res : null} showExplain={showExplain} />
          )}
          {canCheck && !submitted && (
            <div className="checkbar">
              <button type="button" className="btn" onClick={check} disabled={overLimit}>Kiểm tra</button>
              <span className="muted">
                {checked && res ? <b>Điểm tạm: {fmtScore(res.autoScore)}/{fmtScore(res.autoMax)}{res.manualMax ? ` (+${fmtScore(res.manualMax)} điểm giáo viên chấm)` : ""}</b> : "Kiểm tra các câu có đáp án trước khi nộp."}
                {" "}{ex.maxChecks > 0 ? `Đã kiểm tra ${att.c}/${ex.maxChecks} lần.` : att.c ? `Đã kiểm tra ${att.c} lần.` : ""}
              </span>
            </div>
          )}
          {!submitted && <div className="bottom-submit"><button type="button" className="btn primary big" onClick={submit}>Nộp bài ({answeredCount}/{ex.questions.length} câu đã làm)</button></div>}
          {submitted && <div className="bottom-submit"><button type="button" className="btn" onClick={() => setView("submitted")}>Quay lại link nộp bài</button></div>}
        </main>
      </div>
      {chat}
    </div>
  );
}
