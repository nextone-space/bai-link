import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { AiSettingsButton } from "./AiSettings";
import { findFolder, useManifest } from "../lib/content";

export const Logo = () => (
  <Link to="/" className="logo" aria-label="Trang chủ">
    <span className="logo-mark"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 19.5V5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z" /><path d="M9 7h6" /></svg></span>
    <span>Bài tập</span>
  </Link>
);

export function Header({ children, teacher }: { children?: ReactNode; teacher?: boolean }) {
  return (
    <header className="hdr">
      <div className="hdr-l"><Logo />{teacher && <span className="pill amber">Giáo viên</span>}</div>
      {children}
      <AiSettingsButton />
    </header>
  );
}

export const TeacherNav = () => (
  <nav className="tnav" aria-label="Trang giáo viên">
    <NavLink to="/r" end>Mở một bài nộp</NavLink>
    <NavLink to="/grade">Chấm hàng loạt</NavLink>
    <NavLink to="/keys">File đáp án riêng</NavLink>
    <NavLink to="/guide">Hướng dẫn soạn bài</NavLink>
    <NavLink to="/check">Kiểm tra file bài</NavLink>
  </nav>
);

export function Crumbs({ path, last }: { path: string; last?: string }) {
  const parts = path ? path.split("/") : [];
  const { data } = useManifest();
  const title = (i: number) => (data && findFolder(data.tree, parts.slice(0, i + 1).join("/"))?.title) || parts[i];
  return (
    <nav className="crumbs" aria-label="Đường dẫn">
      {parts.map((_p, i) => (
        <span key={i}><Link to={"/f/" + parts.slice(0, i + 1).join("/")}>{title(i)}</Link><span aria-hidden="true">/</span></span>
      ))}
      {last && <b>{last}</b>}
    </nav>
  );
}

export const Msg = ({ kind = "info", children }: { kind?: "info" | "error" | "warn"; children: ReactNode }) => <div className={"msg " + kind} role={kind === "error" ? "alert" : undefined}>{children}</div>;
