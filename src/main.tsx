import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import App from "./App";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter><App /></BrowserRouter>
    {/* Link nộp bài chứa bài làm sau dấu #: bỏ phần hash và query trước khi gửi thống kê. */}
    <Analytics beforeSend={(e) => ({ ...e, url: e.url.replace(/[?#].*$/, "") })} />
  </StrictMode>,
);
