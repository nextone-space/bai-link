import { memo, type ReactNode } from "react";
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

/** Markdown không bật HTML thô (không dùng rehype-raw) nên nội dung không chạy được script. */
export const Md = memo(function Md({ text, dir = "", blank }: { text: string; dir?: string; blank?: (name: string) => ReactNode }) {
  const src = blank ? text.replace(/\{\{\s*([A-Za-z]\w*)\s*\}\}/g, "[ô](#blank-$1)") : text;
  return (
    <div className="md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, [rehypeHighlight, { detect: false, ignoreMissing: true }]]}
        components={{
          img: ({ src, alt }) => <img src={abs(src as string, dir)} alt={alt ?? ""} loading="lazy" />,
          a: ({ href, children }) => {
            if (blank && href?.startsWith("#blank-")) return <>{blank(href.slice(7))}</>;
            return <a href={href} target="_blank" rel="noreferrer noopener">{children}</a>;
          },
        }}
      >
        {src}
      </ReactMarkdown>
    </div>
  );
});
