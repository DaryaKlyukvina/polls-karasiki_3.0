import { useState } from "react";
import { api, ApiError } from "../api/client";
import type { PollDetail, Results } from "../api/types";
import { hint, isValid, toBallot, toggle, type Picks } from "../lib/ballot";
import { LOGO_CAT } from "../lib/cats";
import { deadline, questionsWord } from "../lib/format";
import { IconBack, IconCheck, IconClock, IconNext } from "../components/Icons";

type Step = { kind: "cover" } | { kind: "q"; i: number } | { kind: "review" };

/** Прохождение: обложка → по одному вопросу на экран → проверка → отправка. Один вопрос — сразу вопрос. */
export function AnswerFlow({ poll, initial, onDone, onCancel }: { poll: PollDetail; initial?: Picks; onDone: (r: Results) => void; onCancel?: () => void }) {
  const qs = poll.questions;
  const single = qs.length === 1;
  const [step, setStep] = useState<Step>(single || initial ? { kind: "q", i: 0 } : { kind: "cover" });
  const [picks, setPicks] = useState<Picks>(initial ?? {});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const send = async () => {
    setBusy(true);
    setError("");
    try {
      onDone(await api<Results>(`/polls/${poll.slug}/vote`, { body: toBallot(qs, picks) }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Не удалось отправить ответы.");
    } finally {
      setBusy(false);
    }
  };

  if (step.kind === "cover") {
    return (
      <div className="stack" data-testid="answer-cover">
        <div className="grid-3">
          <div className="tile" style={{ background: "var(--hero)", color: "var(--hero-text)" }}>
            <span className="label" style={{ color: "var(--hero-muted)" }}>вопросов</span>
            <span className="value">{qs.length}</span>
          </div>
          <div className="tile card" style={{ padding: 14 }}>
            <span className="label muted">займёт</span>
            <span className="value">~{Math.max(1, Math.round(qs.length / 3))}<span style={{ fontSize: 14 }}> мин</span></span>
          </div>
          <div className="tile" style={{ background: "var(--tile-alt)" }}>
            <span className="label" style={{ color: "var(--tile-alt-muted)" }}>срок</span>
            <span style={{ fontSize: 15, fontWeight: 800, lineHeight: 1.2 }}>{poll.ends_at ? deadline(poll) : "без срока"}</span>
          </div>
        </div>
        <div className="card row" style={{ flexDirection: "row", fontSize: 14, color: "var(--muted)" }}>
          <IconClock />
          <span>
            Результаты откроются после ответа.{poll.allow_revote ? " Перепройти можно, пока опрос активен." : " Изменить ответ после отправки нельзя."}
          </span>
        </div>
        <button className="btn btn--primary" onClick={() => setStep({ kind: "q", i: 0 })}>
          Начать опрос <IconNext />
        </button>
      </div>
    );
  }

  if (step.kind === "review") {
    const ready = qs.every((q) => isValid(q, picks[q.id]));
    return (
      <div className="stack" data-testid="answer-review">
        <section className="card">
          <h2 className="title-l">Проверьте ответы</h2>
          <p className="muted small">Любой ответ можно изменить до отправки.</p>
        </section>
        {qs.map((q, i) => {
          const chosen = (picks[q.id] ?? []).map((id) => q.options.find((o) => o.id === id)?.text).filter(Boolean);
          return (
            <div className="card" key={q.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 18 }}>
              <span className="q-num">{i + 1}</span>
              <span className="stack spacer" style={{ gap: 2, minWidth: 0 }}>
                <span className="muted small">{q.text}</span>
                <span style={{ fontWeight: 700, color: chosen.length ? "var(--text)" : "var(--warn-text)" }}>{chosen.length ? chosen.join(", ") : "Нет ответа"}</span>
              </span>
              <button className="btn btn--ghost btn--sm" onClick={() => setStep({ kind: "q", i })}>
                Изменить
              </button>
            </div>
          );
        })}
        {error && <p className="alert" role="alert">{error}</p>}
        <div className="grid-3">
          <button className="btn btn--secondary" onClick={() => setStep({ kind: "q", i: qs.length - 1 })}>
            <IconBack />
            Назад
          </button>
          <button className="btn btn--primary" style={{ gridColumn: "span 2" }} disabled={!ready || busy} onClick={send}>
            Отправить ответы
          </button>
        </div>
      </div>
    );
  }

  const i = step.i;
  const q = qs[i];
  const picked = picks[q.id] ?? [];
  const valid = isValid(q, picked);
  const last = i === qs.length - 1;
  const pct = Math.round(((i + 1) / qs.length) * 100);
  const pick = (optionId: number) => setPicks({ ...picks, [q.id]: toggle(q, picked, optionId) });
  const next = () => {
    if (single) send();
    else if (last) setStep({ kind: "review" });
    else setStep({ kind: "q", i: i + 1 });
  };
  const back = () => {
    if (i > 0) setStep({ kind: "q", i: i - 1 });
    else if (!single && !initial) setStep({ kind: "cover" });
    else onCancel?.();
  };

  return (
    <div className="stack" style={{ gap: 12 }} data-testid="answer-question">
      {!single && (
        <div className="card" style={{ borderRadius: 20, gap: 14, padding: "14px 16px 18px" }}>
          <div className="row" style={{ justifyContent: "space-between", fontSize: 14, fontWeight: 600 }}>
            <span>
              Вопрос {i + 1} из {qs.length}
            </span>
            <span className="muted">{questionsWord(qs.length)}</span>
          </div>
          <div className="progress" role="progressbar" aria-valuenow={i + 1} aria-valuemin={1} aria-valuemax={qs.length}>
            <div className="progress-fill" style={{ width: `${pct}%` }} />
            <img className="progress-cat" src={LOGO_CAT} alt="" style={{ left: `calc(${pct}% - 15px)` }} />
          </div>
        </div>
      )}
      <section className="card">
        <h2 style={{ fontSize: 22, fontWeight: 800 }}>{q.text}</h2>
        <p className="muted small" style={{ fontWeight: 500 }}>
          {hint(q, picked)}
        </p>
      </section>
      {q.type === "scale" ? (
        <div className="stack" style={{ gap: 8 }}>
          <div className="scale" role="group" aria-label="Оценка от 1 до 5">
            {q.options.map((o) => (
              <button key={o.id} aria-pressed={picked.includes(o.id)} onClick={() => pick(o.id)}>
                {o.text}
              </button>
            ))}
          </div>
          <div className="row muted small" style={{ justifyContent: "space-between", padding: "0 4px" }}>
            <span>1 — минимум</span>
            <span>5 — максимум</span>
          </div>
        </div>
      ) : (
        <div role="group" aria-label="Варианты ответа" className="stack" style={{ gap: 8 }}>
          {q.options.map((o) => {
            const on = picked.includes(o.id);
            const blocked = !on && q.type === "multiple" && picked.length >= q.max_choices;
            return (
              <button key={o.id} className="option" aria-pressed={on} disabled={blocked} onClick={() => pick(o.id)}>
                <span className={`mark${q.type === "multiple" ? " mark--square" : ""}`}>
                  <IconCheck />
                </span>
                <span>{o.text}</span>
              </button>
            );
          })}
        </div>
      )}
      {error && <p className="alert" role="alert">{error}</p>}
      <div className="grid-3" style={{ marginTop: 4 }}>
        {(!single || onCancel) && (
          <button className="btn btn--secondary" onClick={back} disabled={single && !onCancel}>
            <IconBack />
            Назад
          </button>
        )}
        <button className="btn btn--primary" style={{ gridColumn: single && !onCancel ? "span 3" : "span 2" }} disabled={!valid || busy} onClick={next}>
          {single ? "Отправить" : last ? "Проверить ответы" : "Далее"}
          {!single && !last && <IconNext />}
        </button>
      </div>
    </div>
  );
}
