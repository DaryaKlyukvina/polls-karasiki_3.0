import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, ApiError, download } from "../api/client";
import type { Page, PollDetail, Results, Voter } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { Header } from "../components/Layout";
import { Avatar, Spinner, StateCard, UserLink } from "../components/Misc";
import { ResultsView } from "../components/Results";
import { Comments } from "../components/Comments";
import { ShareModal } from "../components/ShareModal";
import { ReportModal } from "../components/ReportModal";
import { Modal } from "../components/Modal";
import { celebrate } from "../components/CornerCat";
import { useToast } from "../components/Toast";
import { IconChat, IconFile, IconFlag, IconLock, IconQr, IconRetry, IconTrash } from "../components/Icons";
import { AnswerFlow } from "./AnswerFlow";
import { picksFrom } from "../lib/ballot";
import { useLiveResults } from "../lib/live";
import { answersWord, deadline, formatDate, isoToLocal, localToIso, STATUS_LABEL } from "../lib/format";

type LoadError = { status: number; message: string };

export default function PollPage() {
  const { slug = "" } = useParams();
  const { profile } = useAuth();
  const [poll, setPoll] = useState<PollDetail | null>(null);
  const [error, setError] = useState<LoadError | null>(null);
  const [answering, setAnswering] = useState<boolean | null>(null);

  const load = useCallback(async () => {
    try {
      const p = await api<PollDetail>(`/polls/${slug}`);
      setPoll(p);
      setError(null);
      return p;
    } catch (e) {
      setError(e instanceof ApiError ? { status: e.status, message: e.message } : { status: 0, message: "Ошибка загрузки" });
      return null;
    }
  }, [slug]);

  useEffect(() => {
    setPoll(null);
    setAnswering(null);
    load();
  }, [load, profile?.id]);

  const isAuthor = !!poll && profile?.id === poll.author.id;
  const showAnswer = answering ?? (!!poll && poll.can_vote && !poll.has_voted && !isAuthor);
  const live = useLiveResults(slug, !!poll && poll.results_available && !showAnswer, load);

  if (error) return <ErrorState slug={slug} error={error} />;
  if (!poll) {
    return (
      <main className="page">
        <Header />
        <Spinner />
      </main>
    );
  }

  const done = (r: Results) => {
    live.setResults(r);
    setAnswering(false);
    celebrate();
    load();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <main className="page">
      <Header />
      <section className="card">
        <div className="row wrap" style={{ gap: 6 }}>
          <span className={`chip ${poll.status === "active" ? "chip--ok" : poll.status === "draft" ? "chip--accent" : ""}`} data-testid="poll-status">
            {STATUS_LABEL[poll.status]}
          </span>
          <span className="chip">{poll.access_mode === "anonymous" ? "Анонимный" : "Для пользователей"}</span>
          {poll.visibility === "link" && <span className="chip">по ссылке</span>}
          <span className="muted small">{deadline(poll)}</span>
        </div>
        <h1 className="title-xl" data-testid="poll-title">{poll.title}</h1>
        {poll.description && <p className="muted" style={{ whiteSpace: "pre-wrap" }}>{poll.description}</p>}
        <div className="row small muted">
          <Avatar user={poll.author} />
          <span>
            Автор <UserLink user={poll.author} />
          </span>
        </div>
      </section>

      {poll.status === "draft" && isAuthor && <DraftPanel poll={poll} onChange={setPoll} />}

      {poll.status !== "draft" && showAnswer && (
        <AnswerFlow
          poll={poll}
          initial={poll.has_voted ? picksFrom(poll.my_answers) : undefined}
          onDone={done}
          onCancel={poll.has_voted || isAuthor ? () => setAnswering(false) : undefined}
        />
      )}

      {poll.status !== "draft" && !showAnswer && (
        <>
          {poll.results_available ? (
            <>
              <div className="grid-2">
                <div className="tile" style={{ background: "var(--hero)", color: "var(--hero-text)" }}>
                  <span className="label" style={{ color: "var(--hero-muted)" }}>ответов</span>
                  <span className="value" data-testid="total-responses">{live.results?.total_responses ?? poll.responses_count}</span>
                </div>
                <div className="tile" style={{ background: "var(--tile-alt)" }}>
                  <span className="label" style={{ color: "var(--tile-alt-muted)", fontWeight: 600 }}>статус</span>
                  <span style={{ fontSize: 18, fontWeight: 800 }}>{STATUS_LABEL[poll.status]}</span>
                  <span className="small" style={{ color: "var(--tile-alt-muted)" }}>
                    {poll.status === "active" ? (live.mode === "ws" ? "обновляется вживую" : "обновляется каждые 3 с") : `завершён ${formatDate(poll.finished_at)}`}
                  </span>
                </div>
              </div>
              {live.results ? <ResultsView results={live.results} multipleInfo={Object.fromEntries(poll.questions.filter((q) => q.type === "multiple").map((q) => [q.id, q.max_choices]))} /> : <Spinner />}
              {poll.has_voted && <p className="muted small" style={{ padding: "0 4px" }}>Вы уже прошли этот опрос{poll.can_vote ? "" : poll.status === "active" ? " — автор не разрешил перепрохождение." : "."}</p>}
            </>
          ) : (
            poll.status === "finished" && <p className="notice">Опрос завершён.</p>
          )}
          <PollActions poll={poll} isAuthor={isAuthor} onRevote={() => setAnswering(true)} />
          {isAuthor && <AuthorPanel poll={poll} onChange={setPoll} />}
        </>
      )}
      {/* Один экземпляр для обоих режимов: набранный текст не теряется, когда после голоса показываются итоги. */}
      {poll.status !== "draft" && <Comments poll={poll} />}
    </main>
  );
}

function ErrorState({ slug, error }: { slug: string; error: LoadError }) {
  let body;
  if (error.status === 401) {
    body = (
      <StateCard icon={<IconLock />} tone="lock" title="Этот опрос только для пользователей" text="Автор хочет видеть, кто как ответил. Войдите или зарегистрируйтесь, чтобы пройти опрос — после входа вы вернётесь сюда.">
        <Link className="btn btn--primary" to="/login" state={{ back: `/p/${slug}` }}>
          Войти
        </Link>
        <Link className="btn btn--ghost" to="/register" state={{ back: `/p/${slug}` }}>
          Зарегистрироваться
        </Link>
      </StateCard>
    );
  } else if (error.status === 404) {
    body = (
      <StateCard icon={<IconFlag />} tone="flag" title="Опрос не найден" text={`Опроса с кодом «${slug}» нет. Проверьте код или ссылку.`}>
        <Link className="btn btn--primary" to="/">
          На главную
        </Link>
      </StateCard>
    );
  } else {
    body = (
      <StateCard icon={<IconLock />} tone="lock" title={error.status === 403 ? "Опрос недоступен" : "Не удалось открыть опрос"} text={error.message}>
        <Link className="btn btn--primary" to="/">
          На главную
        </Link>
      </StateCard>
    );
  }
  return (
    <main className="page">
      <Header />
      {body}
    </main>
  );
}

function PollActions({ poll, isAuthor, onRevote }: { poll: PollDetail; isAuthor: boolean; onRevote: () => void }) {
  const { profile } = useAuth();
  const [share, setShare] = useState(false);
  const [report, setReport] = useState(false);
  const canAnswer = poll.can_vote && (poll.has_voted || isAuthor);
  const tile = { minHeight: 64, border: "1px solid var(--border)", borderRadius: 18, background: "var(--surface)", fontWeight: 600, fontSize: 13, display: "flex", flexDirection: "column" as const, alignItems: "center", justifyContent: "center", gap: 4 };
  return (
    <>
      <div className={canAnswer ? "grid-3" : "grid-2"}>
        <button style={tile} onClick={() => setShare(true)}>
          <IconQr />
          QR и ссылка
        </button>
        {canAnswer && (
          <button style={tile} onClick={onRevote}>
            <IconRetry />
            {poll.has_voted ? "Перепройти" : "Пройти"}
          </button>
        )}
        <a href="#comments" style={{ ...tile, textDecoration: "none" }}>
          <IconChat />
          Обсуждение
        </a>
      </div>
      {profile && !isAuthor && (
        <button className="link-btn" style={{ alignSelf: "flex-start" }} onClick={() => setReport(true)}>
          Пожаловаться на опрос
        </button>
      )}
      {share && <ShareModal slug={poll.slug} onClose={() => setShare(false)} />}
      {report && <ReportModal target={{ poll_slug: poll.slug }} onClose={() => setReport(false)} />}
    </>
  );
}

function DraftPanel({ poll, onChange }: { poll: PollDetail; onChange: (p: PollDetail) => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [publish, setPublish] = useState(false);
  const [when, setWhen] = useState("");
  const [error, setError] = useState("");
  const scheduled = poll.starts_at && new Date(poll.starts_at) > new Date();
  const doPublish = async (later: boolean) => {
    setError("");
    try {
      const p = await api<PollDetail>(`/polls/${poll.slug}/publish`, { body: later ? { starts_at: localToIso(when) } : {} });
      onChange(p);
      setPublish(false);
      toast(p.status === "active" ? "Опрос опубликован" : "Публикация запланирована");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Не удалось опубликовать");
    }
  };
  const remove = async () => {
    if (!confirm("Удалить черновик?")) return;
    await api(`/polls/${poll.slug}`, { method: "DELETE" });
    toast("Черновик удалён");
    navigate("/me");
  };
  return (
    <section className="card card--hero" data-testid="draft-panel">
      <h2 className="title-l">{scheduled ? `Запланирован на ${formatDate(poll.starts_at, true)}` : "Черновик"}</h2>
      <p style={{ color: "var(--hero-muted)" }}>
        Черновик видите только вы. Вопросов: {poll.questions.length}. После публикации вопросы и варианты изменить будет нельзя.
      </p>
      <div className="grid-3">
        <Link className="btn btn--secondary" to={`/p/${poll.slug}/edit`}>
          Изменить
        </Link>
        <button className="btn btn--primary" style={{ gridColumn: "span 2" }} onClick={() => setPublish(true)}>
          Опубликовать
        </button>
      </div>
      <button className="link-btn" style={{ alignSelf: "flex-start", color: "var(--hero-muted)" }} onClick={remove}>
        Удалить черновик
      </button>
      {publish && (
        <Modal title="Публикация" onClose={() => setPublish(false)}>
          <button className="btn btn--primary" onClick={() => doPublish(false)}>
            Опубликовать сейчас
          </button>
          <div className="card">
            <label className="field">
              <span>Или в заданное время</span>
              <input className="input" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
            </label>
            <button className="btn btn--secondary" disabled={!when} onClick={() => doPublish(true)}>
              Запланировать
            </button>
          </div>
          {error && <p className="alert">{error}</p>}
        </Modal>
      )}
    </section>
  );
}

function AuthorPanel({ poll, onChange }: { poll: PollDetail; onChange: (p: PollDetail) => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [voters, setVoters] = useState<Voter[] | null>(null);
  const [settings, setSettings] = useState(false);
  const [ends, setEnds] = useState(isoToLocal(poll.ends_at));
  const [limit, setLimit] = useState(poll.max_votes ? String(poll.max_votes) : "");
  const [comments, setComments] = useState(poll.comments_enabled);
  const [error, setError] = useState("");
  const active = poll.status === "active";

  const close = async () => {
    if (!confirm("Завершить опрос? Голосовать и комментировать станет нельзя.")) return;
    onChange(await api<PollDetail>(`/polls/${poll.slug}/close`, { method: "POST" }));
    toast("Опрос завершён");
  };
  const remove = async () => {
    if (!confirm("Удалить опрос вместе с ответами и комментариями?")) return;
    await api(`/polls/${poll.slug}`, { method: "DELETE" });
    toast("Опрос удалён");
    navigate("/me");
  };
  const exportAs = async (format: string) => {
    try {
      const name = await download(`/polls/${poll.slug}/export?format=${format}`, `poll-${poll.slug}.${format}`);
      toast(`Скачан файл ${name}`);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Не удалось выгрузить");
    }
  };
  const loadVoters = async () => {
    const page = await api<Page<Voter>>(`/polls/${poll.slug}/voters?limit=100`);
    setVoters(page.items);
  };
  const saveSettings = async () => {
    setError("");
    try {
      const p = await api<PollDetail>(`/polls/${poll.slug}`, {
        method: "PATCH",
        body: { ends_at: localToIso(ends), max_votes: limit ? Number(limit) : null, comments_enabled: comments },
      });
      onChange(p);
      setSettings(false);
      toast("Настройки сохранены");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Не удалось сохранить");
    }
  };
  const optionText = (qid: number, oid: number) => poll.questions.find((q) => q.id === qid)?.options.find((o) => o.id === oid)?.text ?? "?";

  return (
    <section className="card" data-testid="author-panel">
      <h2 style={{ fontSize: 16, fontWeight: 700 }}>Управление опросом</h2>
      <div className="row wrap">
        <span className="muted small spacer" style={{ fontWeight: 600 }}>
          Выгрузить результаты
        </span>
        {["xlsx", "csv", "pdf"].map((f) => (
          <button key={f} className="btn btn--ghost btn--sm" onClick={() => exportAs(f)}>
            <IconFile />
            {f.toUpperCase()}
          </button>
        ))}
      </div>
      {poll.access_mode === "registered" && (
        <div className="stack">
          {voters === null ? (
            <button className="btn btn--ghost btn--sm" onClick={loadVoters}>
              Список проголосовавших
            </button>
          ) : voters.length === 0 ? (
            <p className="muted small">Пока никто не проголосовал.</p>
          ) : (
            <div className="table-box">
              <table className="table" data-testid="voters">
                <thead>
                  <tr>
                    <th>Участник</th>
                    <th>Ответы</th>
                  </tr>
                </thead>
                <tbody>
                  {voters.map((v) => (
                    <tr key={v.user.id}>
                      <td>@{v.user.nickname}</td>
                      <td>{v.answers.map((a) => a.option_ids.map((o) => optionText(a.question_id, o)).join(", ")).join(" · ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {active && (
        <div className="grid-2">
          <button className="btn btn--secondary btn--sm" onClick={() => setSettings(true)}>
            Срок и комментарии
          </button>
          <button className="btn btn--secondary btn--sm" onClick={close}>
            Завершить опрос
          </button>
        </div>
      )}
      <button className="btn btn--danger btn--sm" onClick={remove}>
        <IconTrash />
        Удалить опрос
      </button>
      <p className="muted small">{answersWord(poll.responses_count)} · код {poll.slug}</p>
      {settings && (
        <Modal title="Настройки активного опроса" onClose={() => setSettings(false)}>
          <label className="field">
            <span>Завершить автоматически (необязательно)</span>
            <input className="input" type="datetime-local" value={ends} onChange={(e) => setEnds(e.target.value)} />
          </label>
          <label className="field">
            <span>Лимит прохождений (необязательно)</span>
            <input className="input" type="number" min={1} value={limit} onChange={(e) => setLimit(e.target.value)} />
          </label>
          <label className="check">
            <input type="checkbox" checked={comments} onChange={(e) => setComments(e.target.checked)} /> Комментарии включены
          </label>
          {error && <p className="alert">{error}</p>}
          <button className="btn btn--primary" onClick={saveSettings}>
            Сохранить
          </button>
        </Modal>
      )}
    </section>
  );
}
