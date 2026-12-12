import { useId } from "react";
import type { Exercise, Question } from "../engine/schema";
import type { QResult } from "../engine/grade";
import { fmtScore } from "../engine/grade";
import { Md } from "./Md";

const TYPE_LABEL: Record<string, string> = {
  single: "Chọn một đáp án", multi: "Chọn nhiều đáp án", text: "Trả lời ngắn", number: "Điền số",
  fill: "Điền vào ô trống", long: "Tự luận", code: "Viết code", custom: "Tương tác",
};
const STATUS: Record<string, [string, string]> = {
  correct: ["Đúng", "ok"], partial: ["Đúng một phần", "mid"], wrong: ["Sai", "bad"], blank: ["Chưa trả lời", "bad"], manual: ["Chờ chấm tay", "pending"],
};

export interface QProps {
  ex: Exercise; q: Question; index: number; value: unknown; onChange?: (v: unknown) => void;
  readOnly?: boolean; result?: QResult;
  showExplain?: boolean;   // hiện lời giải + đáp án đúng
  showCorrect?: boolean;
  order?: string[];
  teacher?: ReactNodeLike; // ô nhập điểm tay (trang chấm)
  dir?: string;
}
type ReactNodeLike = React.ReactNode;

export function QuestionCard({ ex, q, index, value, onChange, readOnly, result, showExplain, showCorrect, order, teacher, dir = "" }: QProps) {
  const uid = useId();
  const mark = result && result.auto ? STATUS[result.status] : result ? STATUS.manual : null;
  const tone = result?.auto ? STATUS[result.status][1] : "";
  const ro = !!readOnly;
  const correctSet = new Set(q.answer?.correct === undefined ? [] : Array.isArray(q.answer.correct) ? q.answer.correct : [q.answer.correct]);

  let opts = q.options ?? [];
  if (order) opts = order.map((id) => opts.find((o) => o.id === id)!).filter(Boolean);

  const body = (() => {
    switch (q.type) {
      case "single": case "multi": {
        const multi = q.type === "multi";
        const chosen = new Set(Array.isArray(value) ? (value as string[]) : value ? [String(value)] : []);
        return (
          <div className="opts" role={multi ? "group" : "radiogroup"}>
            {opts.map((o, i) => {
              const on = chosen.has(o.id);
              const cls = ["opt", on ? "on" : "", showCorrect && correctSet.has(o.id) ? "right" : "", showCorrect && on && !correctSet.has(o.id) && correctSet.size ? "wrong" : ""].join(" ");
              return (
                <label key={o.id} className={cls}>
                  <input type={multi ? "checkbox" : "radio"} name={uid + q.id} checked={on} disabled={ro}
                    onChange={() => {
                      if (!onChange) return;
                      if (!multi) return onChange(o.id);
                      const n = new Set(chosen); n.has(o.id) ? n.delete(o.id) : n.add(o.id);
                      onChange(opts.map((x) => x.id).filter((id) => n.has(id)).sort());
                    }} />
                  <b>{String.fromCharCode(65 + i)}.</b>
                  <span><Md text={o.text} dir={dir} /></span>
                </label>
              );
            })}
          </div>
        );
      }
      case "text": case "number":
        return <input className="field" type="text" inputMode={q.type === "number" ? "decimal" : undefined} readOnly={ro} aria-label={`Trả lời câu ${index}`}
          value={(value as string) ?? ""} placeholder={q.type === "number" ? "Nhập một số" : "Nhập câu trả lời"} onChange={(e) => onChange?.(e.target.value)} />;
      case "long": case "code":
        return <textarea className={"field area" + (q.type === "code" ? " mono" : "")} rows={q.type === "code" ? 10 : 6} readOnly={ro} spellCheck={q.type !== "code"}
          aria-label={`Trả lời câu ${index}`} value={(value as string) ?? ""} onChange={(e) => onChange?.(e.target.value)}
          placeholder={q.type === "code" ? `Viết code${q.lang ? " " + q.lang : ""} ở đây` : "Viết câu trả lời của em"} />;
      case "custom":
        return <div className="note">Câu này chỉ làm được trong bài HTML tương tác.</div>;
      default: return null;
    }
  })();

  const blankFn = q.type === "fill" ? (name: string) => {
    const obj = (value && typeof value === "object" ? value : {}) as Record<string, string>;
    const ok = result?.blanks?.[name];
    return <input className={"blank" + (ok === true ? " ok" : ok === false ? " bad" : "")} readOnly={ro} aria-label={`Ô ${name}`} size={Math.max(6, (obj[name]?.length ?? 0) + 2)}
      value={obj[name] ?? ""} onChange={(e) => onChange?.({ ...obj, [name]: e.target.value })} />;
  } : undefined;

  return (
    <article className={"qcard " + tone} id={"q-" + q.id}>
      <div className="qhead">
        <span className="qnum">Câu {index}</span>
        <span className="qmeta">· {fmtScore(q.points)} điểm · {TYPE_LABEL[q.type]}</span>
        {mark && <span className={"badge " + mark[1]}>{mark[0]}{result?.auto && result.status === "partial" ? ` (${fmtScore(result.earned)}/${fmtScore(result.max)})` : ""}</span>}
      </div>
      {q.prompt && <div className="qprompt"><Md text={q.prompt} dir={dir} blank={blankFn} /></div>}
      {body}
      {q.hint && !ro && <details className="hint"><summary>Gợi ý</summary><Md text={q.hint} dir={dir} /></details>}
      {showExplain && showCorrect && q.type === "text" && q.answer?.accept?.length ? <div className="solution"><b>Đáp án.</b> {q.answer.accept.join(" · ")}</div> : null}
      {showExplain && showCorrect && q.type === "number" && q.answer?.value !== undefined ? <div className="solution"><b>Đáp án.</b> {fmtScore(q.answer.value)}{q.answer.tolerance ? ` (sai số ±${fmtScore(q.answer.tolerance)})` : ""}</div> : null}
      {showExplain && showCorrect && q.type === "fill" && q.answer?.blanks ? <div className="solution"><b>Đáp án.</b> {Object.entries(q.answer.blanks).map(([k, v]) => `${k}: ${v[0]}`).join(" · ")}</div> : null}
      {showExplain && q.explain && <div className="solution"><b>Lời giải.</b> <Md text={q.explain} dir={dir} /></div>}
      {showCorrect && q.answer?.rubric && <div className="solution rubric"><b>Tiêu chí chấm.</b><pre>{q.answer.rubric}</pre></div>}
      {teacher}
    </article>
  );
}
