import { Header } from "../components/Shell";
import { Md } from "../components/Md";
import { Link } from "react-router-dom";
import guide from "./guide.md?raw";

export default function Guide() {
  return (
    <div className="page">
      <Header><div className="grow" /><Link to="/" className="btn">Về danh sách bài</Link></Header>
      <main className="main guide">
        <div className="title-block">
          <h1>Hướng dẫn soạn bài</h1>
          <p className="muted">Định dạng file bài tập Markdown và HTML, cách đặt thư mục, chấm điểm và bảo mật đáp án.</p>
        </div>
        <Md text={guide} />
      </main>
    </div>
  );
}
