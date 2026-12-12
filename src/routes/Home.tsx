import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Header, Msg } from "../components/Shell";
import { attemptStatus } from "../lib/attempt";
import { findFolder, flatten, useManifest, type ExNode, type FolderNode } from "../lib/content";

const TYPE_NAME: Record<string, string> = { single: "Trắc nghiệm", multi: "Trắc nghiệm", text: "Trả lời ngắn", number: "Số", fill: "Điền khuyết", long: "Tự luận", code: "Code", custom: "Kéo thả / tương tác" };
const typeSummary = (n: ExNode) => [...new Set(n.types.map((t) => TYPE_NAME[t]))].join(", ");

function Card({ n }: { n: ExNode }) {
  const st = attemptStatus(n.id, n.version, n.questions);
  const num = /^(\d+)-/.exec(n.path.split("/").pop()!)?.[1];
  const pill = n.answerMode === "private" ? { c: "amber", t: "Bài kiểm tra" } : st.state === "done" ? { c: "green", t: "Đã nộp" } : st.state === "doing" ? { c: "blue", t: "Đang làm" } : { c: "gray", t: "Chưa làm" };
  return (
    <Link to={"/ex/" + n.path} className={"card" + (st.state === "doing" ? " doing" : "")}>
      <div className="card-top"><span className="muted">{num ? `Bài ${num}` : "Bài"}</span><span className={"pill " + pill.c}>{pill.t}</span></div>
      <div className="card-title">{n.title}</div>
      <div className="muted">{n.questions} câu · {typeSummary(n)}{n.selfCheck ? " · Tự kiểm tra" : ""}</div>
      {st.state === "doing" && <>
        <div className="bar" aria-hidden="true"><div style={{ width: `${(st.answered / n.questions) * 100}%` }} /></div>
        <div className="blue-t">Làm tiếp · {st.answered}/{n.questions} câu</div></>}
      {st.state !== "doing" && n.answerMode === "private" && <div className="muted">Đáp án do giáo viên giữ</div>}
      {st.state === "new" && n.answerMode !== "private" && <div className="muted">{n.timeLimit ? `Khoảng ${n.timeLimit} phút` : `${n.maxScore} điểm`}</div>}
      {st.state === "done" && <div className="green-t">Đã nộp, bài đã khoá</div>}
    </Link>
  );
}

function sections(f: FolderNode, trail: string[] = []): { title: string; items: ExNode[] }[] {
  const out: { title: string; items: ExNode[] }[] = [];
  const direct = f.children.filter((c): c is ExNode => c.type === "exercise");
  if (direct.length) out.push({ title: [...trail, f.title].filter(Boolean).join(" · "), items: direct });
  for (const c of f.children) if (c.type === "folder" && !c.hidden) out.push(...sections(c, f.path ? [...trail, f.title] : trail));
  return out;
}

export default function Home() {
  const params = useParams(); const path = params["*"] ?? "";
  const { data, loading, error } = useManifest();
  const [q, setQ] = useState("");
  const root = data?.tree;
  const courses = root?.children.filter((c): c is FolderNode => c.type === "folder" && !c.hidden) ?? [];
  const cur = root ? findFolder(root, path) : null;
  const top = path.split("/")[0];
  const secs = useMemo(() => {
    if (!cur) return [];
    const base = sections(cur);
    const needle = q.trim().toLowerCase();
    if (!needle) return base;
    return base.map((s) => ({ ...s, items: s.items.filter((i) => i.title.toLowerCase().includes(needle)) })).filter((s) => s.items.length);
  }, [cur, q]);
  const all = cur ? flatten(cur) : [];
  const stats = all.reduce((a, n) => { a[attemptStatus(n.id, n.version, n.questions).state]++; return a; }, { done: 0, doing: 0, new: 0 });
  const errs = data?.errors ?? [];

  return (
    <div className="page">
      <Header>
        <label className="search"><input type="search" aria-label="Tìm bài tập" placeholder="Tìm bài tập theo tên" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <Link to="/guide" className="btn ghost">Hướng dẫn soạn bài</Link>
        <Link to="/r" className="btn">Chấm bài nộp</Link>
      </Header>
      <div className="body">
        <nav className="side" aria-label="Khoá học">
          <div className="side-h">Khoá học</div>
          <Link to="/" className={"side-i" + (!path ? " cur" : "")}>Tất cả<span className="muted">{root ? flatten(root).length : 0} bài</span></Link>
          {courses.map((c) => <Link key={c.path} to={"/f/" + c.path} className={"side-i" + (top === c.path ? " cur" : "")}>{c.title}<span className="muted">{flatten(c).length} bài</span></Link>)}
        </nav>
        <main className="main">
          {loading && <p className="muted">Đang tải danh sách bài…</p>}
          {error && <Msg kind="error">Không tải được danh sách bài ({String(error.message)}). Nếu đang soạn bài, hãy chạy npm run dev; nếu đã deploy, kiểm tra bước build.</Msg>}
          {errs.length > 0 && <Msg kind="warn"><b>Có {errs.length} file cần sửa:</b>{errs.map((e) => <div key={e.path}><code>{e.path}</code>{e.issues.map((i, k) => <div key={k}>dòng {i.line}: {i.message}</div>)}</div>)}</Msg>}
          {cur && <>
            <div className="titlebar">
              <div><h1>{cur.title}</h1><p className="muted">{cur.description ?? "Chọn một bài để làm. Bài đang làm dở được giữ nguyên trên máy này."}</p></div>
              <div className="stats">
                <div className="stat"><b>{stats.done}</b><span>Đã nộp</span></div>
                <div className="stat"><b className="blue-t">{stats.doing}</b><span>Đang làm</span></div>
                <div className="stat"><b>{stats.new}</b><span>Chưa làm</span></div>
              </div>
            </div>
            {secs.map((s) => <section key={s.title}><h2>{s.title}</h2><div className="cards">{s.items.map((n) => <Card key={n.id} n={n} />)}</div></section>)}
            {!secs.length && <p className="muted">{q ? "Không có bài nào khớp." : "Chưa có bài tập nào. Thêm file .md hoặc .html vào thư mục content/."}</p>}
          </>}
          {data && !cur && <Msg kind="warn">Không có thư mục “{path}”. <Link to="/">Về danh sách</Link></Msg>}
        </main>
      </div>
    </div>
  );
}
