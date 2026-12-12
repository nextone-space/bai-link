import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { MAX_LINK } from "../engine/codec";

const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } };

export function SubmitPanel({ payload, submitTo, title }: { payload: string; submitTo?: string; title: string }) {
  const link = `${location.origin}/r#${payload}`;
  const [msg, setMsg] = useState(""); const [qr, setQr] = useState<string | null>(null); const [showQr, setShowQr] = useState(false);
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 2500); };
  useEffect(() => { if (showQr && !qr) QRCode.toDataURL(link, { margin: 1, width: 280, errorCorrectionLevel: "L" }).then(setQr, () => setQr("")); }, [showQr, qr, link]);
  const long = link.length > MAX_LINK;
  const canShare = typeof navigator !== "undefined" && "share" in navigator;
  return (
    <section className="panel">
      <label className="lbl">Link nộp bài
        <div className="row">
          <input className="field" readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
          <button type="button" className="btn primary" onClick={async () => flash((await copy(link)) ? "Đã sao chép link" : "Không sao chép được, hãy chọn và copy thủ công")}>Sao chép link</button>
        </div>
      </label>
      <div className="grid3">
        <button type="button" className="btn big" disabled={!canShare} title={canShare ? "" : "Trình duyệt này không hỗ trợ chia sẻ"} onClick={() => navigator.share({ title: `Bài nộp: ${title}`, url: link }).catch(() => {})}>Chia sẻ</button>
        <button type="button" className="btn big" aria-expanded={showQr} onClick={() => setShowQr((v) => !v)}>Mã QR</button>
        {submitTo
          ? <a className="btn big" href={`mailto:${submitTo}?subject=${encodeURIComponent("Nộp bài: " + title)}&body=${encodeURIComponent(link)}`}>Gửi email cho giáo viên</a>
          : <button type="button" className="btn big" disabled title="Bài này chưa khai báo submitTo">Gửi email cho giáo viên</button>}
      </div>
      {showQr && <div className="qr">{qr ? <img src={qr} alt="Mã QR của link nộp bài" width={280} height={280} /> : qr === "" ? "Link quá dài để tạo mã QR." : "Đang tạo…"}</div>}
      {long && (
        <div className="warn">
          <b>Link dài {link.length.toLocaleString("vi-VN")} ký tự.</b> Một số ứng dụng chat có thể cắt mất phần cuối.
          <div>Nếu giáo viên không mở được, hãy gửi mã bài làm thay cho link. <button type="button" className="linkbtn" onClick={async () => flash((await copy(payload)) ? "Đã sao chép mã bài làm" : "Không sao chép được")}>Sao chép mã bài làm</button></div>
        </div>
      )}
      <div className="toast" role="status" aria-live="polite">{msg}</div>
    </section>
  );
}
