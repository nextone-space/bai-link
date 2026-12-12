import { useEffect, useMemo, useRef, useState } from "react";
import DOMPurify from "dompurify";
import type { Exercise } from "../engine/schema";
import type { GradeResult } from "../engine/grade";
import { baseDir } from "../lib/content";

let sdkP: Promise<string> | null = null;
const loadSdk = () => (sdkP ??= fetch("/exercise-sdk.js").then((r) => r.text()));

interface Props {
  ex: Exercise; answers: Record<string, unknown>; onChange?: (qid: string, v: unknown) => void;
  locked?: boolean; result?: GradeResult | null; showExplain?: boolean;
}

/** Bài HTML chạy trong iframe sandbox (không allow-same-origin), nói chuyện với app qua postMessage. */
export function HtmlExercise({ ex, answers, onChange, locked, result, showExplain }: Props) {
  const [sdk, setSdk] = useState<string | null>(null);
  useEffect(() => { void loadSdk().then(setSdk); }, []);
  const ref = useRef<HTMLIFrameElement>(null);
  const [h, setH] = useState(400);
  const ready = useRef(false);
  const latest = useRef({ answers, locked, result, showExplain });
  latest.current = { answers, locked, result, showExplain };

  const srcDoc = useMemo(() => {
    if (sdk === null) return "";
    let html = ex.html ?? "";
    const base = `${location.origin}/exercises/${baseDir(ex.path)}/`;
    const hasSdk = /exercise-sdk\.js/.test(html);
    if (hasSdk) html = html.replace(/(src=["'])\/?(?:\.\/)?exercise-sdk\.js/gi, `$1${location.origin}/exercise-sdk.js`);
    const inject = `<base href="${base}">` + (hasSdk ? "" : `<script>${sdk.replace(/<\/script/gi, "<\\/script")}</script>`);
    if (!/<!doctype/i.test(html)) html = "<!doctype html>" + html;
    return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + inject) : html.replace(/<html[^>]*>/i, (m) => m + "<head>" + inject + "</head>") || inject + html;
  }, [ex, sdk]);

  const send = (msg: object) => ref.current?.contentWindow?.postMessage({ source: "exercise-app", ...msg }, "*");
  const pushResult = () => {
    const { result, showExplain } = latest.current; if (!result) return;
    send({ type: "result", result: ex.questions.map((q) => ({
      id: q.id, status: result.per[q.id]?.status ?? "manual",
      explain: showExplain && q.explain ? DOMPurify.sanitize(q.explain) : undefined,
    })) });
  };

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow || !e.data || e.data.source !== "exercise-sdk") return;
      const m = e.data;
      if (m.type === "ready") { ready.current = true; send({ type: "restore", answers: latest.current.answers }); if (latest.current.locked) send({ type: "lock" }); pushResult(); }
      else if (m.type === "change") onChange?.(m.questionId, m.value);
      else if (m.type === "resize" && typeof m.height === "number") setH(Math.max(200, Math.min(m.height + 4, 20000)));
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ex, onChange]);

  useEffect(() => { if (ready.current && locked) send({ type: "lock" }); }, [locked]);
  useEffect(() => { if (ready.current) pushResult(); }, [result, showExplain]);

  if (sdk === null) return <div className="html-ex" style={{ height: 200 }} />;
  return <iframe ref={ref} title={ex.title} className="html-ex" style={{ height: h }} sandbox="allow-scripts allow-forms" srcDoc={srcDoc} />;
}
