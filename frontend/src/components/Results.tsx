import { useState } from "react";
import type { QuestionResult, Results } from "../api/types";
import { catFor, tintFor } from "../lib/cats";
import { formatPercent, TYPE_LABEL } from "../lib/format";
import { IconDown, IconUp } from "./Icons";

/** Шкала с котиком на конце (стиль утверждённых макетов). */
export function ResultBars({ question, sort = true, limit }: { question: QuestionResult; sort?: boolean; limit?: number }) {
  const rows = (sort && question.type !== "scale" ? [...question.options].sort((a, b) => b.votes - a.votes) : question.options).map((o, i) => ({ ...o, i }));
  const shown = limit ? rows.slice(0, limit) : rows;
  return (
    <div className="stack" style={{ gap: 20 }}>
      {shown.map((o) => {
        const pct = Math.max(0, Math.min(100, o.percent));
        return (
          <div className="bar-row" key={o.id} data-testid="result-row">
            <div className="bar-head">
              <span style={{ fontWeight: 600 }}>{o.text}</span>
              <span className="muted" style={{ flex: "none" }}>
                <b>{formatPercent(o.percent)}</b> · {o.votes}
              </span>
            </div>
            <div className="bar" role="img" aria-label={`${o.text}: ${formatPercent(o.percent)}, голосов ${o.votes}`}>
              <div className="bar-fill" style={{ width: `${pct}%`, background: tintFor(o.i) }} />
              <img className="bar-cat" src={catFor(o.i)} alt="" style={{ left: `calc(${pct}% - 14px)` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ScaleSummary({ question, total }: { question: QuestionResult; total: number }) {
  const sum = question.options.reduce((s, o) => s + Number(o.text) * o.votes, 0);
  const avg = total ? (sum / total).toFixed(1).replace(".", ",") : "—";
  const max = Math.max(1, ...question.options.map((o) => o.votes));
  return (
    <div className="row" style={{ alignItems: "flex-end", gap: 16 }}>
      <div className="stack" style={{ gap: 2, flex: "none" }}>
        <span style={{ fontSize: 40, fontWeight: 800, lineHeight: 1 }} data-testid="scale-avg">{avg}</span>
        <span className="muted small">средняя из 5</span>
      </div>
      <div className="grid-5" style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(5, minmax(0,1fr))", gap: 6, alignItems: "end" }}>
        {question.options.map((o) => (
          <div key={o.id} className="stack" style={{ alignItems: "center", gap: 4 }}>
            <span className="muted small">{o.votes}</span>
            <div style={{ width: "100%", height: Math.round((o.votes / max) * 96), minHeight: 3, background: "var(--t0)", borderRadius: "8px 8px 4px 4px", transition: "height .6s" }} />
            <span style={{ fontSize: 13, fontWeight: 700 }}>{o.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function leader(q: QuestionResult, total: number) {
  if (q.type === "scale") {
    const sum = q.options.reduce((s, o) => s + Number(o.text) * o.votes, 0);
    return { text: `Средняя оценка ${total ? (sum / total).toFixed(1).replace(".", ",") : "—"} из 5`, cat: catFor(0) };
  }
  const sorted = [...q.options].sort((a, b) => b.votes - a.votes);
  return { text: `${sorted[0]?.text ?? "—"} · ${formatPercent(sorted[0]?.percent ?? 0)}`, cat: catFor(0) };
}

/** Итоги: один вопрос — сразу шкалы; анкета — раскрывающиеся карточки. */
export function ResultsView({ results, multipleInfo }: { results: Results; multipleInfo?: Record<number, number> }) {
  const qs = results.questions;
  const [open, setOpen] = useState<Record<number, boolean>>(() => Object.fromEntries(qs.slice(0, 3).map((q) => [q.id, true])));
  const [all, setAll] = useState<Record<number, boolean>>({});
  if (qs.length === 1) {
    const q = qs[0];
    return (
      <section className="card" style={{ gap: 22 }}>
        <div className="row">
          <h2 className="spacer" style={{ fontSize: 16, fontWeight: 700 }}>Результаты</h2>
          <span className="chip chip--ok">● в реальном времени</span>
        </div>
        {q.type === "scale" ? <ScaleSummary question={q} total={results.total_responses} /> : <ResultBars question={q} />}
      </section>
    );
  }
  const allOpen = qs.every((q) => open[q.id]);
  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: "space-between", padding: "4px 4px 0" }}>
        <span className="muted small" style={{ fontWeight: 600 }}>Вопросы</span>
        <button className="link-btn" onClick={() => setOpen(Object.fromEntries(qs.map((q) => [q.id, !allOpen])))}>
          {allOpen ? "Свернуть все" : "Развернуть все"}
        </button>
      </div>
      <nav aria-label="Вопросы" className="hscroll" style={{ gap: 6 }}>
        {qs.map((q, i) => (
          <button
            key={q.id}
            aria-label={`Вопрос ${i + 1}`}
            aria-pressed={!!open[q.id]}
            onClick={() => setOpen({ ...open, [q.id]: !open[q.id] })}
            style={{ flex: "none", width: 44, height: 44, borderRadius: 14, fontWeight: 700, border: "1px solid var(--border)", ...(open[q.id] ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "var(--accent)" } : { background: "var(--surface)" }) }}
          >
            {i + 1}
          </button>
        ))}
      </nav>
      {qs.map((q, i) => {
        const isOpen = !!open[q.id];
        const lead = leader(q, results.total_responses);
        const many = q.type !== "scale" && q.options.length > 5;
        return (
          <section className="card" key={q.id} data-testid="survey-question">
            <button
              onClick={() => setOpen({ ...open, [q.id]: !isOpen })}
              aria-expanded={isOpen}
              style={{ border: 0, background: "transparent", padding: 0, textAlign: "left", display: "flex", gap: 12, alignItems: "flex-start", minHeight: 44 }}
            >
              <span className="q-num">{i + 1}</span>
              <span className="stack spacer" style={{ gap: 4 }}>
                <span className="muted small" style={{ fontWeight: 600 }}>
                  {TYPE_LABEL[q.type]}
                  {multipleInfo?.[q.id] ? ` · до ${multipleInfo[q.id]}` : ""}
                </span>
                <span style={{ fontSize: 16, fontWeight: 700 }}>{q.text}</span>
              </span>
              <span className="muted">{isOpen ? <IconUp /> : <IconDown />}</span>
            </button>
            {!isOpen ? (
              <div className="row" style={{ background: "var(--field)", borderRadius: 14, padding: "8px 12px", gap: 10 }}>
                <img src={lead.cat} alt="" style={{ width: 26, height: 26 }} />
                <span className="muted" style={{ fontSize: 14 }}>
                  Лидер: <b style={{ color: "var(--text)" }}>{lead.text}</b>
                </span>
              </div>
            ) : (
              <div className="stack" style={{ gap: 20 }}>
                {q.type === "multiple" && <p className="notice small">Можно было выбрать несколько вариантов, поэтому проценты считаются от числа участников и в сумме больше 100%.</p>}
                {q.type === "scale" ? <ScaleSummary question={q} total={results.total_responses} /> : <ResultBars question={q} limit={all[q.id] ? undefined : 5} />}
                {many && (
                  <button className="btn btn--ghost btn--sm" onClick={() => setAll({ ...all, [q.id]: !all[q.id] })}>
                    {all[q.id] ? "Свернуть" : `Показать все ${q.options.length}`}
                  </button>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
