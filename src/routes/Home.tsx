import { Link, useParams } from "react-router-dom";
import { Crumbs, Header, Msg } from "../components/Shell";
import { Tree } from "../components/Tree";
import { attemptStatus } from "../lib/attempt";
import { findFolder, flatten, parentPath, useManifest, type ExNode, type FolderNode } from "../lib/content";

const TYPE_NAME: Record<string, string> = { single: "Trắc nghiệm", multi: "Trắc nghiệm", text: "Trả lời ngắn", number: "Số", fill: "Điền khuyết", long: "Tự luận", code: "Code", custom: "Kéo thả / tương tác" };
const typeSummary = (n: ExNode) => [...new Set(n.types.map((t) => TYPE_NAME[t]))].join(", ");
const countStats = (f: FolderNode) => flatten(f).reduce((a, n) => { a[attemptStatus(n.id, n.version, n.questions).state]++; return a; }, { done: 0, doing: 0, new: 0 });

function Card({ n }: { n: ExNode }) {
  const st = attemptStatus(n.id, n.version, n.questions);
  const num = /^(\d+)-/.exec(n.path.split("/").pop()!)?.[1];
  const pill = n.answerMode === "private" ? { c: "amber", t: "Bài kiểm tra" } : st.state === "done" ? { c: "green", t: "Đã nộp" } : st.state === "doing" ? { c: "blue", t: "Đang làm" } : { c: "gray", t: "Chưa làm" };
  return (
    <Link to={"/ex/" + n.path} className={"card" + (st.state === "doing" ? " doing" : "")}>
      <div className="card-top"><span className="muted">{num ? `Bài ${Number(num)}` : "Bài"}</span><span className={"pill " + pill.c}>{pill.t}</span></div>
      <div className="card-title">{n.title}</div>
      {n.description && <div className="muted">{n.description}</div>}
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

function FolderCard({ f }: { f: FolderNode }) {
  const total = flatten(f).length; const s = countStats(f);
  const subs = f.children.filter((c) => c.type === "folder" && !c.hidden).length;
  return (
    <Link to={"/f/" + f.path} className="card folder">
      <div className="card-top"><span className="muted">{subs ? `${subs} nhóm con` : "Nhóm bài"}</span><span className="pill blue">{total} bài</span></div>
      <div className="card-title">{f.title}</div>
      {f.description && <div className="muted">{f.description}</div>}
      <div className="bar" aria-hidden="true"><div style={{ width: total ? `${(s.done / total) * 100}%` : 0 }} /></div>
      <div className="muted small">{s.done}/{total} bài đã nộp{s.doing ? ` · ${s.doing} đang làm` : ""}</div>
    </Link>
  );
}

const STEPS = [
  ["1", "Chọn bài", "Mở một nhóm ở danh sách bên trái hoặc tìm theo tên."],
  ["2", "Làm và tự kiểm tra", "Bài tự lưu trên máy này; bấm Kiểm tra để xem đúng sai ngay."],
  ["3", "Nộp bằng link", "Gửi link bài làm cho giáo viên, không cần tài khoản."],
];

export default function Home() {
  const path = useParams()["*"] ?? "";
  const { data, loading, error } = useManifest();
  const root = data?.tree;
  const cur = root ? (path ? findFolder(root, path) : root) : null;
  const errs = data?.errors ?? [];
  const folders = cur?.children.filter((c): c is FolderNode => c.type === "folder" && !c.hidden) ?? [];
  const exercises = cur?.children.filter((c): c is ExNode => c.type === "exercise") ?? [];
  const doing = !path && root ? flatten(root).filter((n) => attemptStatus(n.id, n.version, n.questions).state === "doing") : [];
  const stats = cur ? countStats(cur) : null;

  return (
    <div className="page">
      <Header>
        {path && cur ? <Crumbs path={parentPath(path)} last={cur.title} /> : <span className="grow" />}
        <Link to="/guide" className="btn ghost">Hướng dẫn soạn bài</Link>
        <Link to="/r" className="btn">Chấm bài nộp</Link>
      </Header>
      <div className="body">
        <Tree current={path} />
        <main className="main">
          {loading && <p className="muted">Đang tải danh sách bài…</p>}
          {error && <Msg kind="error">Không tải được danh sách bài ({String(error.message)}). Nếu đang soạn bài, hãy chạy npm run dev; nếu đã deploy, kiểm tra bước build.</Msg>}
          {errs.length > 0 && <Msg kind="warn"><b>Có {errs.length} file cần sửa:</b>{errs.map((e) => <div key={e.path}><code>{e.path}</code>{e.issues.map((i, k) => <div key={k}>dòng {i.line}: {i.message}</div>)}</div>)}</Msg>}

          {cur && !path && <>
            <section className="hero">
              <h1>Bài tập trực tuyến</h1>
              <p>Luyện tập và ôn thi theo từng chủ đề. Làm ngay trên trình duyệt, tự kiểm tra kết quả, rồi nộp bài bằng một đường link.</p>
              <ol className="steps">{STEPS.map(([n, t, d]) => <li key={n}><span className="step-n">{n}</span><div><b>{t}</b><div className="muted">{d}</div></div></li>)}</ol>
            </section>
            {doing.length > 0 && <section><h2>Đang làm dở</h2><div className="cards">{doing.map((n) => <Card key={n.id} n={n} />)}</div></section>}
            <section>
              <h2>Các nhóm bài</h2>
              {folders.length ? <div className="cards">{folders.map((f) => <FolderCard key={f.path} f={f} />)}</div> : !loading && <p className="muted">Chưa có nhóm nào. Thêm thư mục vào content/.</p>}
              {exercises.length > 0 && <div className="cards" style={{ marginTop: 16 }}>{exercises.map((n) => <Card key={n.id} n={n} />)}</div>}
            </section>
          </>}

          {cur && path && stats && <>
            <div className="titlebar">
              <div><h1>{cur.title}</h1><p className="muted">{cur.description ?? "Chọn một nhóm hoặc một bài để làm. Bài đang làm dở được giữ nguyên trên máy này."}</p></div>
              <div className="stats">
                <div className="stat"><b>{stats.done}</b><span>Đã nộp</span></div>
                <div className="stat"><b className="blue-t">{stats.doing}</b><span>Đang làm</span></div>
                <div className="stat"><b>{stats.new}</b><span>Chưa làm</span></div>
              </div>
            </div>
            {folders.length > 0 && <section><h2>Nhóm con</h2><div className="cards">{folders.map((f) => <FolderCard key={f.path} f={f} />)}</div></section>}
            {exercises.length > 0 && <section><h2>Bài tập</h2><div className="cards">{exercises.map((n) => <Card key={n.id} n={n} />)}</div></section>}
            {!folders.length && !exercises.length && <p className="muted">Nhóm này chưa có bài tập nào. Thêm file .md hoặc .html vào thư mục tương ứng trong content/.</p>}
          </>}
          {data && !cur && <Msg kind="warn">Không có thư mục “{path}”. <Link to="/">Về trang chủ</Link></Msg>}
        </main>
      </div>
    </div>
  );
}
