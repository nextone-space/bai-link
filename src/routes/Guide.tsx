import { useState } from "react";
import { Link } from "react-router-dom";
import { Header, Msg } from "../components/Shell";
import { Md } from "../components/Md";
import { useAsync } from "../lib/content";

const abs = (p: string) => new URL(p, window.location.origin).href;
const promptFor = (url: string) => `Bạn là giáo viên giỏi, giúp tôi soạn bài tập cho web bài tập trực tuyến.

1. Đọc kỹ tài liệu định dạng bài tập tại: ${url}
   (Nếu bạn không mở được link, tôi sẽ dán hoặc đính kèm nội dung file guide.md ngay sau tin nhắn này.)
2. Dựa vào tài liệu đó, tạo bài tập theo yêu cầu:
   - Lớp / môn / chủ đề: [điền vào]
   - Số câu và mức độ: [ví dụ 10 câu, từ dễ đến khó]
   - Dạng câu hỏi mong muốn: [trắc nghiệm, điền khuyết, tự luận…]
3. Yêu cầu đầu ra:
   - Xuất MỘT file Markdown hoàn chỉnh (.md) trong một khối code duy nhất, đúng cú pháp trong tài liệu (front matter có id, version, title; selfCheck: true; mỗi câu có đáp án và lời giải ngắn).
   - id chỉ dùng chữ thường không dấu, số, gạch ngang; mã câu hỏi q1, q2… không trùng nhau.
   - Tự kiểm tra lại đáp án cho chính xác trước khi trả lời.
   - Cuối cùng gợi ý tên file (dạng NN-ten-bai.md) và thư mục nên đặt trong content/ theo quy ước lớp → môn → chủ đề.`;

async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* thử cách cũ */ }
  const t = document.createElement("textarea"); t.value = text; t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select();
  const ok = document.execCommand("copy"); t.remove(); return ok;
}

export default function Guide() {
  const { data: guide, loading, error } = useAsync(async () => { const r = await fetch("/guide.md", { cache: "no-cache" }); if (!r.ok) throw new Error(String(r.status)); return r.text(); }, []);
  const [toast, setToast] = useState("");
  const say = (t: string) => { setToast(t); setTimeout(() => setToast(""), 2500); };
  const rawUrl = abs("/guide.md");
  const download = () => {
    if (!guide) return;
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([guide], { type: "text/markdown;charset=utf-8" })); a.download = "guide.md"; a.click(); URL.revokeObjectURL(a.href);
  };
  return (
    <div className="page">
      <Header><div className="grow" /><Link to="/check" className="btn">Kiểm tra file &amp; bài mẫu</Link><Link to="/" className="btn">Về danh sách bài</Link></Header>
      <main className="main guide">
        <div className="title-block">
          <h1>Hướng dẫn soạn bài</h1>
          <p className="muted">Định dạng file bài tập Markdown và HTML, cách đặt thư mục, chấm điểm và bảo mật đáp án.</p>
        </div>
        <section className="panel ai-help">
          <h2>Nhờ AI soạn bài giúp</h2>
          <p className="muted">Đưa tài liệu này cho ChatGPT, Claude.ai hoặc Gemini để AI viết sẵn file bài tập đúng định dạng. Tải file <code>guide.md</code> và đính kèm vào cuộc trò chuyện, hoặc gửi link bên dưới nếu AI đọc được web.</p>
          <div className="actions">
            <button type="button" className="btn primary" disabled={!guide} onClick={download}>⬇ Tải guide.md</button>
            <button type="button" className="btn" onClick={async () => say((await copy(rawUrl)) ? "Đã sao chép link guide.md" : "Không sao chép được, hãy chép tay: " + rawUrl)}>Sao chép link guide.md</button>
            <button type="button" className="btn" onClick={async () => say((await copy(abs("/guide"))) ? "Đã sao chép link trang hướng dẫn" : "Không sao chép được")}>Sao chép link trang này</button>
            <button type="button" className="btn" onClick={async () => say((await copy(promptFor(rawUrl))) ? "Đã sao chép prompt mẫu, dán vào ChatGPT / Claude" : "Không sao chép được")}>Sao chép prompt mẫu</button>
          </div>
          <div className="toast" role="status">{toast}</div>
          <p className="muted small">Sau khi AI trả file <code>.md</code>, tải lên trang <Link to="/check">Kiểm tra file bài</Link> để soát lỗi và xem thử (có cả bài mẫu để tải về), rồi đặt vào thư mục tương ứng trong <code>content/</code>, chạy <code>npm run check</code>, rồi deploy. Hãy đọc lại đề và đáp án trước khi giao cho người học.</p>
        </section>
        {loading && <p className="muted">Đang tải…</p>}
        {error && <Msg kind="error">Không tải được hướng dẫn ({String(error.message)}).</Msg>}
        {guide && <Md text={guide} />}
      </main>
    </div>
  );
}
