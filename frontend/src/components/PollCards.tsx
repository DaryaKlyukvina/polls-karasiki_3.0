import { Link } from "react-router-dom";
import type { PollSummary } from "../api/types";
import { catForPoll } from "../lib/cats";
import { answersWord, deadline, questionsWord, STATUS_LABEL } from "../lib/format";
import { IconArrow } from "./Icons";

export function PopularCard({ poll }: { poll: PollSummary }) {
  return (
    <Link to={`/p/${poll.slug}`} className="poll-card" data-testid="popular-card">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <img src={catForPoll(poll.id)} alt="" style={{ width: 34, height: 34 }} />
        <span className="muted small">{answersWord(poll.responses_count)}</span>
      </div>
      <span style={{ fontSize: 15, fontWeight: 700, minHeight: 40 }}>{poll.title}</span>
      <span className="muted small" style={{ fontWeight: 700 }}>
        {questionsWord(poll.questions_count)} · {deadline(poll)}
      </span>
      <span style={{ marginTop: 2, minHeight: 40, borderRadius: 12, background: "var(--field)", fontSize: 14, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>Пройти</span>
    </Link>
  );
}

export function FinishedRow({ poll }: { poll: PollSummary }) {
  return (
    <Link to={`/p/${poll.slug}`} className="poll-row" data-testid="finished-row">
      {poll.top_option ? (
        <img src={catForPoll(poll.id)} alt="" style={{ width: 36, height: 36, flex: "none" }} />
      ) : (
        <span className="mini-bars" aria-hidden="true">
          <span style={{ height: 10 }} />
          <span style={{ height: 18 }} />
          <span style={{ height: 14 }} />
        </span>
      )}
      <span className="stack spacer" style={{ gap: 2, minWidth: 0 }}>
        <span style={{ fontSize: 15, fontWeight: 700 }}>{poll.title}</span>
        <span className="muted small">
          {poll.top_option ? (
            <>
              Итог: <b style={{ color: "var(--text)" }}>{poll.top_option.text} · {Math.round(poll.top_option.percent)}%</b>
            </>
          ) : (
            questionsWord(poll.questions_count)
          )}
        </span>
        <span className="muted small">{answersWord(poll.responses_count)}</span>
      </span>
      <span className="muted">
        <IconArrow />
      </span>
    </Link>
  );
}

export function PollListItem({ poll, to }: { poll: PollSummary; to?: string }) {
  const chip = poll.status === "active" ? "chip chip--ok" : poll.status === "draft" ? "chip chip--accent" : "chip";
  return (
    <Link to={to ?? `/p/${poll.slug}`} className="poll-row" data-testid="poll-item">
      <img src={catForPoll(poll.id)} alt="" style={{ width: 36, height: 36, flex: "none" }} />
      <span className="stack spacer" style={{ gap: 4, minWidth: 0 }}>
        <span className="row wrap" style={{ gap: 6 }}>
          <span className={chip}>{STATUS_LABEL[poll.status]}</span>
          {poll.visibility === "link" && <span className="chip">по ссылке</span>}
          {poll.access_mode === "registered" && <span className="chip">для пользователей</span>}
        </span>
        <span style={{ fontSize: 15, fontWeight: 700 }}>{poll.title}</span>
        <span className="muted small">
          {questionsWord(poll.questions_count)} · {answersWord(poll.responses_count)} · @{poll.author.nickname}
        </span>
      </span>
      <span className="muted">
        <IconArrow />
      </span>
    </Link>
  );
}
