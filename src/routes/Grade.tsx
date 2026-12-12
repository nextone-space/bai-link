import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Header, Msg, TeacherNav } from "../components/Shell";
import { fmtScore } from "../engine/grade";
import { extractPayload } from "../engine/codec";
import { reviewSubmission, type Reviewed } from "../lib/review";
import { useTeacher } from "../lib/teacher";
import { AiConfigPanel, isSug, type SugState } from "../components/AiGrade";
import { pool, suggestScore, useAiReady } from "../lib/chat/grader";

const csvCell = (v: unknown) => { const s = String(v ?? ""); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const num = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

export default function Grade() {
  const keys = useTeacher((s) => s.keys); const manual = useTeacher((s) => s.manual); const setManual = useTeacher((s) => s.setManual);
  const [text, setText] = useState("");
  const [rows, setRows] = useState<{ r: Reviewed; payload: string }[]>([]);
  const [bad, setBad] = useState<string[]>([]);
  const [busy, setBusy] = useState(false); const [onlyManual, setOnlyManual] = useState(false);

  const ai = useAiReady();
  const [sug, setSug] = useState<Record<string, SugState>>({});
  const [aiBusy, setAiBusy] = useState(false);
  const sk = (check: string, qid: string) => `${check}:${qid}`;
  const jobs = rows.flatMap(({ r }) => r.res.manualIds.filter((id) => manual[r.check]?.[id] === undefined && !isSug(sug[sk(r.check, id)])).map((id) => ({ r, id })));
  async function askAll() {
    setAiBusy(true);
    await pool(jobs, 3, async ({ r, id }) => {
      const k = sk(r.check, id); setSug((m) => ({ ...m, [k]: "loading" }));
      try { const v = await suggestScore(r.ex, r.ex.questions.find((q) => q.id === id)!, r.sub.a[id]); setSug((m) => ({ ...m, [k]: v })); }
      catch (e) { setSug((m) => ({ ...m, [k]: { error: (e as Error).message } })); }
    });
    setAiBusy(false);
  }
  const applicable = rows.flatMap(({ r }) => r.res.manualIds.filter((id) => manual[r.check]?.[id] === undefined && isSug(sug[sk(r.check, id)])).map((id) => ({ r, id })));
  const applyAll = () => applicable.forEach(({ r, id }) => setManual(r.check, id, (sug[sk(r.check, id)] as { score: number }).score));
  const firstErr = Object.values(sug).find((x) => typeof x === "object" && "error" in x) as { error: string } | undefined;

  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  async function run() {
    setBusy(true); const ok: typeof rows = []; const errs: string[] = []; const seen = new Set<string>();
    for (const l of lines) {
      try {
        const r = await reviewSubmission(l, keys);
        if (seen.has(r.check)) continue; seen.add(r.check);
        ok.push({ r, payload: extractPayload(l) });
      } catch (e) { errs.push(`${l.slice(0, 40)}… — ${(e as Error).message}`); }
    }
    setRows(ok); setBad(errs); setBusy(false);
  }

  const total = (r: Reviewed) => r.res.autoScore + r.res.manualIds.reduce((s, id) => s + (manual[r.check]?.[id] ?? 0), 0);
  const pending = (r: Reviewed) => r.res.manualIds.some((id) => manual[r.check]?.[id] === undefined);
  const groups = useMemo(() => {
    const m = new Map<string, typeof rows>();
    for (const x of rows) { const k = `${x.r.ex.id}@v${x.r.ex.version}`; m.set(k, [...(m.get(k) ?? []), x]); }
    return [...m.entries()];
  }, [rows]);
  const avg = rows.length ? rows.reduce((s, x) => s + total(x.r), 0) / rows.length : 0;

  function exportCsv(list: typeof rows) {
    const ex = list[0].r.ex;
    const fields = [...new Set(list.flatMap((x) => Object.keys(x.r.sub.s ?? {})))];
    const head = [...fields, ...ex.questions.map((q) => q.id), "tong", "so_lan_kiem_tra", "nop_luc"];
    const body = list.map(({ r }) => [
      ...fields.map((f) => r.sub.s?.[f] ?? ""),
      ...ex.questions.map((q) => { const p = r.res.per[q.id]; return p.auto ? num(p.earned) : manual[r.check]?.[q.id] !== undefined ? num(manual[r.check][q.id]) : ""; }),
      num(total(r)), r.sub.c ?? 0, r.sub.t1 ? new Date(r.sub.t1 * 1000).toISOString() : "",
    ]);
    const csv = "﻿" + [head, ...body].map((l) => l.map(csvCell).join(";")).join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = `${ex.id}-v${ex.version}.csv`; a.click(); URL.revokeObjectURL(a.href);
  }

  return (
    <div className="page"><Header teacher><TeacherNav /></Header>
      <main className="main">
        <div className="titlebar"><div><h1>Chấm hàng loạt</h1><p className="muted">Dán nhiều link nộp bài, mỗi dòng một link. Điểm tay chỉ lưu trong localStorage của máy này.</p></div></div>
        <div className="grid3">
          <section className="panel span2">
            <label className="lbl" htmlFor="links">Dán link nộp bài, mỗi dòng một link</label>
            <textarea id="links" className="field area mono" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="https://…/r#v1.eJyr…" />
            <div className="row"><button type="button" className="btn primary" disabled={!lines.length || busy} onClick={run}>{busy ? "Đang chấm…" : `Chấm ${lines.length} bài`}</button>
              <span className="muted">{rows.length ? `${rows.length} link hợp lệ` : ""}{bad.length ? ` · ${bad.length} link lỗi` : ""}</span></div>
          </section>
          <section className="panel">
            <div className="side-h">Tổng quan</div>
            <div className="grid2">
              <div><div className="big-n">{rows.length ? num(avg) : "—"}</div><div className="muted">Điểm trung bình</div></div>
              <div><div className="big-n amber-t">{rows.filter((x) => pending(x.r)).length}</div><div className="muted">Bài cần chấm tay</div></div>
              <div><div className="big-n">{rows.length}</div><div className="muted">Bài đã nhận</div></div>
              <div><div className="big-n red-t">{rows.filter((x) => x.r.versionMismatch || x.r.hashChanged || x.r.archived).length}</div><div className="muted">Khác phiên bản</div></div>
            </div>
          </section>
        </div>
        <AiConfigPanel />
        {rows.length > 0 && (
          <div className="row wrap-r">
            <button type="button" className="btn" disabled={!ai || aiBusy || !jobs.length} onClick={askAll}>{aiBusy ? "AI đang chấm…" : `✨ AI gợi ý điểm cho ${jobs.length} câu chưa chấm`}</button>
            <button type="button" className="btn" disabled={!applicable.length} onClick={applyAll}>Dùng {applicable.length} điểm gợi ý</button>
            <span className="muted small">Điểm gợi ý hiện mờ trong ô; di chuột để xem nhận xét. Chỉ ghi điểm khi thầy/cô bấm “Dùng”.</span>
          </div>
        )}
        {firstErr && <Msg kind="error">{firstErr.error}</Msg>}
        {bad.length > 0 && <Msg kind="error">{bad.map((b, i) => <div key={i}>{b}</div>)}</Msg>}
        {groups.map(([k, list]) => {
          const ex = list[0].r.ex; const shown = onlyManual ? list.filter((x) => pending(x.r)) : list;
          const manualQs = new Set(list.flatMap((x) => x.r.res.manualIds));
          return (
            <section className="panel nopad" key={k}>
              <div className="panel-h"><h2>{ex.title} <span className="muted">· v{ex.version}</span></h2>
                <label className="chk"><input type="checkbox" checked={onlyManual} onChange={(e) => setOnlyManual(e.target.checked)} /> Chỉ hiện bài cần chấm tay</label>
                <button type="button" className="btn" onClick={() => exportCsv(list)}>Xuất CSV</button></div>
              <div className="tscroll"><table className="tbl">
                <thead><tr><th>Học sinh</th><th>Lớp</th>{ex.questions.map((q, i) => <th key={q.id} className="c">{manualQs.has(q.id) ? `C${i + 1} ${q.type === "code" ? "code" : "tự luận"} (${fmtScore(q.points)})` : `C${i + 1}`}</th>)}<th className="c">Tổng</th><th>Ghi chú</th></tr></thead>
                <tbody>{shown.map(({ r, payload }) => (
                  <tr key={r.check}>
                    <td><Link to={{ pathname: "/r", hash: payload }}>{r.sub.s?.name ?? "(không tên)"}</Link></td><td>{r.sub.s?.class ?? ""}</td>
                    {ex.questions.map((q) => { const p = r.res.per[q.id];
                      if (!p.auto) return <td key={q.id} className="c"><input className={"field sm" + (manual[r.check]?.[q.id] === undefined ? " todo" : "")} aria-label={`Điểm câu ${q.id} của ${r.sub.s?.name ?? "học sinh"}`} placeholder={isSug(sug[sk(r.check, q.id)]) ? "AI: " + num((sug[sk(r.check, q.id)] as { score: number }).score) : sug[sk(r.check, q.id)] === "loading" ? "…" : "Chấm"} size={4}
                        title={isSug(sug[sk(r.check, q.id)]) ? (sug[sk(r.check, q.id)] as { comment: string }).comment : undefined}
                        value={manual[r.check]?.[q.id] !== undefined ? String(manual[r.check][q.id]).replace(".", ",") : ""}
                        onChange={(e) => { const t = e.target.value.trim().replace(",", "."); if (t === "") return setManual(r.check, q.id, null); const n = Number(t); if (Number.isFinite(n)) setManual(r.check, q.id, Math.min(Math.max(n, 0), q.points)); }} /></td>;
                      return <td key={q.id} className={"c " + (p.status === "correct" ? "g" : p.status === "partial" ? "a" : "r")}>{num(p.earned)}</td>; })}
                    <td className="c"><b>{num(total(r))}</b></td>
                    <td className="muted">{[r.sub.c ? `Tự kiểm tra ${r.sub.c} lần` : "", r.versionMismatch ? "Bài đã sửa, không có bản cũ" : r.archived ? "Chấm theo bản cũ" : "", r.hashChanged ? "Nội dung đổi" : "", r.needsKey ? "Thiếu file đáp án" : ""].filter(Boolean).join(" · ")}</td>
                  </tr>))}</tbody>
              </table></div>
            </section>);
        })}
      </main>
    </div>
  );
}
