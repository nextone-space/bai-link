import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { normalize } from "../engine/normalize";
import { attemptStatus } from "../lib/attempt";
import { flatten, useManifest, type ExNode, type FolderNode } from "../lib/content";
import type { ManifestNode } from "../engine/schema";

const fold = (s: string) => normalize(s, { ignoreDiacritics: true });
const prefixes = (p: string) => { const a = p.split("/").filter(Boolean); return a.map((_, i) => a.slice(0, i + 1).join("/")); };
const visible = (c: ManifestNode, cur: string) => c.type === "exercise" || !c.hidden || cur === c.path || cur.startsWith(c.path + "/");

function Row({ n, cur, open, toggle, depth }: { n: ManifestNode; cur: string; open: Set<string>; toggle: (p: string) => void; depth: number }) {
  const pad = { paddingLeft: 8 + depth * 14 };
  if (n.type === "exercise") {
    const st = attemptStatus(n.id, n.version, n.questions); const on = cur === n.path;
    return (
      <Link to={"/ex/" + n.path} className={"tr ex" + (on ? " cur" : "")} style={pad} aria-current={on ? "page" : undefined}>
        <span className={"dot sm " + (st.state === "done" ? "done" : on ? "cur" : st.state === "doing" ? "doing" : "")} aria-hidden="true" />
        <span className="tr-t">{n.title}</span>
      </Link>
    );
  }
  const isOpen = open.has(n.path); const on = cur === n.path;
  return (
    <>
      <div className={"tr fold" + (on ? " cur" : "")} style={pad}>
        <button type="button" className="tr-chev" onClick={() => toggle(n.path)} aria-expanded={isOpen} aria-label={(isOpen ? "Thu gọn " : "Mở rộng ") + n.title}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ transform: isOpen ? "rotate(90deg)" : undefined }} aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
        </button>
        <Link to={"/f/" + n.path} className="tr-t" aria-current={on ? "page" : undefined}>{n.title}</Link>
        <span className="tr-n">{flatten(n).length}</span>
      </div>
      {isOpen && n.children.filter((c) => visible(c, cur)).map((c) => <Row key={c.path} n={c} cur={cur} open={open} toggle={toggle} depth={depth + 1} />)}
    </>
  );
}

/** Cây thư mục bên trái, có ô tìm kiếm trên toàn bộ bài. `current` là đường dẫn thư mục hoặc bài đang mở. */
export function Tree({ current = "" }: { current?: string }) {
  const { data } = useManifest();
  const [open, setOpen] = useState<Set<string>>(() => new Set(prefixes(current)));
  const [q, setQ] = useState("");
  const [mobile, setMobile] = useState(false);
  useEffect(() => { setOpen((s) => new Set([...s, ...prefixes(current)])); setMobile(false); }, [current]);
  const toggle = (p: string) => setOpen((s) => { const n = new Set(s); if (n.has(p)) n.delete(p); else n.add(p); return n; });

  const root = data?.tree;
  const needle = fold(q.trim());
  const hits = useMemo(() => {
    if (!root || !needle) return [];
    const out: { n: ExNode; where: string }[] = [];
    const walk = (f: FolderNode, trail: string[]) => {
      for (const c of f.children) {
        if (c.type === "folder") walk(c, f.path ? [...trail, f.title] : trail);
        else if (fold(c.title + " " + (c.description ?? "") + " " + trail.join(" ")).includes(needle)) out.push({ n: c, where: trail.join(" › ") });
      }
    };
    walk(root, []); return out;
  }, [root, needle]);

  const allOpen = open.size > 0;
  return (
    <nav className={"side tree" + (mobile ? " m-open" : "")} aria-label="Danh sách bài tập">
      <button type="button" className="tree-toggle btn" onClick={() => setMobile(!mobile)} aria-expanded={mobile}>☰ Danh sách bài</button>
      <div className="tree-body">
        <label className="tree-search"><input type="search" aria-label="Tìm bài tập" placeholder="Tìm bài tập…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        {needle ? (
          <div role="list" aria-label="Kết quả tìm kiếm">
            {hits.map(({ n, where }) => (
              <Link key={n.id} to={"/ex/" + n.path} className={"tr ex hit" + (current === n.path ? " cur" : "")} role="listitem">
                <span className="tr-t">{n.title}{where && <small className="muted">{where}</small>}</span>
              </Link>
            ))}
            {!hits.length && <p className="muted small tree-empty">Không có bài nào khớp “{q}”.</p>}
          </div>
        ) : (
          <>
            <div className="tree-tools">
              <Link to="/" className={"tr home" + (!current ? " cur" : "")}>Trang chủ</Link>
              {root && <button type="button" className="linkbtn small" onClick={() => setOpen(allOpen ? new Set() : new Set(flattenFolders(root)))}>{allOpen ? "Thu gọn" : "Mở hết"}</button>}
            </div>
            {root?.children.filter((c) => visible(c, current)).map((c) => <Row key={c.path} n={c} cur={current} open={open} toggle={toggle} depth={0} />)}
            {!root && <p className="muted small tree-empty">Đang tải…</p>}
          </>
        )}
      </div>
    </nav>
  );
}
const flattenFolders = (f: FolderNode): string[] => f.children.flatMap((c) => (c.type === "folder" ? [c.path, ...flattenFolders(c)] : []));
