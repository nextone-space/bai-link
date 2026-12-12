import { createContext, memo, useContext, useMemo, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import "katex/dist/katex.min.css";
import "highlight.js/styles/github.css";

const abs = (src: string | undefined, dir: string) => {
  if (!src || /^([a-z]+:|\/|#|data:)/i.test(src)) return src;
  return `/exercises/${dir ? dir + "/" : ""}${src}`.replace(/\/\.\//g, "/");
};

const PLUGINS_REMARK = [remarkGfm, remarkMath];
const PLUGINS_REHYPE: any[] = [rehypeKatex, [rehypeHighlight, { detect: false, ignoreMissing: true }]];

function BlankOrLink({ href, children }: { href?: string; children?: ReactNode }) {
  const blank = useContext(BlankCtx);
  if (blank && href?.startsWith("#blank-")) return <>{blank(href.slice(7))}</>;
  return <a href={href} target="_blank" rel="noreferrer noopener">{children}</a>;
}
const makeComponents = (dir: string) => ({
  img: ({ src, alt }: { src?: string; alt?: string }) => <img src={abs(src, dir)} alt={alt ?? ""} loading="lazy" />,
  a: BlankOrLink,
});

type BlankFn = ((name: string) => ReactNode) | undefined;
const BlankCtx = createContext<BlankFn>(undefined);

/** Markdown không bật HTML thô (không dùng rehype-raw) nên nội dung không chạy được script. */
export const Md = memo(function Md({ text, dir = "", blank }: { text: string; dir?: string; blank?: (name: string) => ReactNode }) {
  const src = blank ? text.replace(/\{\{\s*([A-Za-z]\w*)\s*\}\}/g, "[ô](#blank-$1)") : text;
  // `components` phải ổn định giữa các lần render, nếu không React tạo lại ô nhập và người dùng mất focus khi gõ.
  return (
    <BlankCtx.Provider value={blank}>
      <div className="md">
        <ReactMarkdown remarkPlugins={PLUGINS_REMARK} rehypePlugins={PLUGINS_REHYPE} components={useMemo(() => makeComponents(dir), [dir])}>
          {src}
        </ReactMarkdown>
      </div>
    </BlankCtx.Provider>
  );
});
