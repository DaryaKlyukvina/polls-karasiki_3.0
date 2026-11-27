import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { PollDetail, QuestionType } from "../api/types";
import { Header } from "../components/Layout";
import { Spinner } from "../components/Misc";
import { IconDown, IconPlus, IconTrash, IconUp } from "../components/Icons";
import { emptyQuestion, fromPoll, toInput, validateQuestions, type DraftQuestion, type Settings } from "../lib/constructor";
import { isoToLocal, localToIso, TYPE_LABEL } from "../lib/format";
import { useToast } from "../components/Toast";

const DEFAULTS: Settings = { title: "", description: "", access_mode: "anonymous", visibility: "public", allow_revote: false, comments_enabled: true, ends_at: null, max_votes: null };
const DRAFT_KEY = "polls.constructor.draft";

/** Конструктор: создание опроса и редактирование черновика. */
export default function Constructor() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [loading, setLoading] = useState(!!slug);
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [ends, setEnds] = useState("");
  const [questions, setQuestions] = useState<DraftQuestion[]>([emptyQuestion()]);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!slug) {
      // Несохранённый черновик хранится в браузере (ТЗ, п. 3.4.3).
      try {
        const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");
        if (saved?.questions?.length) {
          setSettings(saved.settings);
          setQuestions(saved.questions);
          setEnds(saved.ends ?? "");
        }
      } catch {
        /* повреждённый черновик */
      }
      return;
    }
    api<PollDetail>(`/polls/${slug}`)
      .then((p) => {
        if (p.status !== "draft") {
          navigate(`/p/${slug}`, { replace: true });
          return;
        }
        setSettings({ title: p.title, description: p.description ?? "", access_mode: p.access_mode, visibility: p.visibility, allow_revote: p.allow_revote, comments_enabled: p.comments_enabled, ends_at: p.ends_at, max_votes: p.max_votes });
        setEnds(isoToLocal(p.ends_at));
        setQuestions(fromPoll(p));
      })
      .catch((e) => setErrors([e instanceof ApiError ? e.message : "Не удалось загрузить опрос"]))
      .finally(() => setLoading(false));
  }, [slug, navigate]);

  useEffect(() => {
    if (slug) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ settings, questions, ends }));
    } catch {
      /* нет места */
    }
  }, [slug, settings, questions, ends]);

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setSettings({ ...settings, [k]: v });
  const updateQ = (key: string, patch: Partial<DraftQuestion>) => setQuestions(questions.map((q) => (q.key === key ? { ...q, ...patch } : q)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= questions.length) return;
    const next = [...questions];
    [next[i], next[j]] = [next[j], next[i]];
    setQuestions(next);
  };
  const changeType = (q: DraftQuestion, type: QuestionType) => {
    const options = type === "scale" ? [] : q.options.length >= 2 ? q.options : ["", ""];
    updateQ(q.key, { type, options, min_choices: 1, max_choices: type === "multiple" ? Math.min(2, options.length) : 1 });
  };

  const save = async () => {
    const errs = validateQuestions(questions);
    if (!settings.title.trim()) errs.unshift("Введите название опроса.");
    setErrors(errs);
    if (errs.length) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setBusy(true);
    const body = { ...settings, title: settings.title.trim(), description: settings.description?.trim() || null, ends_at: localToIso(ends), max_votes: settings.max_votes || null, questions: toInput(questions) };
    try {
      const p = await api<PollDetail>(slug ? `/polls/${slug}` : "/polls", { method: slug ? "PATCH" : "POST", body });
      if (!slug) localStorage.removeItem(DRAFT_KEY);
      toast("Черновик сохранён");
      navigate(`/p/${p.slug}`);
    } catch (e) {
      setErrors(e instanceof ApiError ? describe(e) : ["Не удалось сохранить опрос."]);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setBusy(false);
    }
  };

  if (loading)
    return (
      <main className="page">
        <Header />
        <Spinner />
      </main>
    );

  return (
    <main className="page">
      <Header />
      <h1 className="title-xl" style={{ padding: "0 4px" }}>{slug ? "Редактирование черновика" : "Новый опрос"}</h1>
      {errors.length > 0 && (
        <div className="alert" role="alert" data-testid="constructor-errors">
          {errors.map((e) => (
            <div key={e}>{e}</div>
          ))}
        </div>
      )}
      <section className="card">
        <label className="field">
          <span>Название</span>
          <input className="input" value={settings.title} onChange={(e) => set("title", e.target.value)} maxLength={200} placeholder="Например, какой язык изучаем?" />
        </label>
        <label className="field">
          <span>Описание (необязательно)</span>
          <textarea className="textarea" value={settings.description ?? ""} onChange={(e) => set("description", e.target.value)} maxLength={1000} />
        </label>
      </section>

      {questions.map((q, i) => (
        <section className="card" key={q.key} data-testid="constructor-question">
          <div className="row">
            <span className="q-num">{i + 1}</span>
            <select className="select spacer" value={q.type} onChange={(e) => changeType(q, e.target.value as QuestionType)} aria-label={`Тип вопроса ${i + 1}`}>
              {(["single", "multiple", "scale"] as QuestionType[]).map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABEL[t]}
                </option>
              ))}
            </select>
            <button className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Выше">
              <IconUp />
            </button>
            <button className="icon-btn" onClick={() => move(i, 1)} disabled={i === questions.length - 1} aria-label="Ниже">
              <IconDown />
            </button>
            <button className="icon-btn" onClick={() => setQuestions(questions.filter((x) => x.key !== q.key))} disabled={questions.length === 1} aria-label={`Удалить вопрос ${i + 1}`}>
              <IconTrash />
            </button>
          </div>
          <input className="input" value={q.text} onChange={(e) => updateQ(q.key, { text: e.target.value })} maxLength={300} placeholder="Текст вопроса" aria-label={`Текст вопроса ${i + 1}`} />
          {q.type === "scale" ? (
            <p className="notice small">Варианты «1»…«5» создаются автоматически.</p>
          ) : (
            <div className="stack" style={{ gap: 8 }}>
              {q.options.map((o, j) => (
                <div className="row" key={j}>
                  <input className="input" value={o} onChange={(e) => updateQ(q.key, { options: q.options.map((x, k) => (k === j ? e.target.value : x)) })} maxLength={200} placeholder={`Вариант ${j + 1}`} aria-label={`Вопрос ${i + 1}, вариант ${j + 1}`} />
                  <button className="icon-btn" onClick={() => updateQ(q.key, { options: q.options.filter((_, k) => k !== j), max_choices: Math.min(q.max_choices, q.options.length - 1) })} disabled={q.options.length <= 2} aria-label={`Удалить вариант ${j + 1}`}>
                    <IconTrash />
                  </button>
                </div>
              ))}
              <button className="btn btn--ghost btn--sm" onClick={() => updateQ(q.key, { options: [...q.options, ""] })} disabled={q.options.length >= 10}>
                <IconPlus size={18} />
                Добавить вариант
              </button>
              {q.type === "multiple" && (
                <div className="grid-2">
                  <label className="field">
                    <span>Минимум</span>
                    <input className="input" type="number" min={1} max={q.options.length} value={q.min_choices} onChange={(e) => updateQ(q.key, { min_choices: Number(e.target.value) })} />
                  </label>
                  <label className="field">
                    <span>Максимум</span>
                    <input className="input" type="number" min={1} max={q.options.length} value={q.max_choices} onChange={(e) => updateQ(q.key, { max_choices: Number(e.target.value) })} />
                  </label>
                </div>
              )}
            </div>
          )}
        </section>
      ))}
      <button className="btn btn--secondary" onClick={() => setQuestions([...questions, emptyQuestion()])}>
        <IconPlus />
        Добавить вопрос
      </button>

      <section className="card">
        <h2 style={{ fontSize: 16, fontWeight: 700 }}>Настройки</h2>
        <div className="field">
          <span>Кто может пройти</span>
          <div className="segmented" role="group" aria-label="Режим голосования">
            <button aria-pressed={settings.access_mode === "anonymous"} onClick={() => set("access_mode", "anonymous")}>Все, анонимно</button>
            <button aria-pressed={settings.access_mode === "registered"} onClick={() => set("access_mode", "registered")}>Только пользователи</button>
          </div>
        </div>
        <div className="field">
          <span>Где виден</span>
          <div className="segmented" role="group" aria-label="Видимость">
            <button aria-pressed={settings.visibility === "public"} onClick={() => set("visibility", "public")}>В каталоге</button>
            <button aria-pressed={settings.visibility === "link"} onClick={() => set("visibility", "link")}>Только по ссылке</button>
          </div>
        </div>
        <label className="check">
          <input type="checkbox" checked={settings.allow_revote} onChange={(e) => set("allow_revote", e.target.checked)} /> Разрешить перепрохождение
        </label>
        <label className="check">
          <input type="checkbox" checked={settings.comments_enabled} onChange={(e) => set("comments_enabled", e.target.checked)} /> Включить комментарии
        </label>
        <div className="grid-2">
          <label className="field">
            <span>Завершить (необязательно)</span>
            <input className="input" type="datetime-local" value={ends} onChange={(e) => setEnds(e.target.value)} />
          </label>
          <label className="field">
            <span>Лимит прохождений</span>
            <input className="input" type="number" min={1} value={settings.max_votes ?? ""} onChange={(e) => set("max_votes", e.target.value ? Number(e.target.value) : null)} placeholder="без лимита" />
          </label>
        </div>
      </section>
      <button className="btn btn--primary" onClick={save} disabled={busy} data-testid="save-draft">
        Сохранить черновик
      </button>
      <p className="muted small" style={{ padding: "0 4px" }}>
        После сохранения откроется страница опроса, где его можно опубликовать сразу или в заданное время.
      </p>
    </main>
  );
}

/** Вложенные ошибки сервера: {"questions":[{"text":["..."]}]} → понятные строки. */
function describe(e: ApiError): string[] {
  const data = e.data as Record<string, unknown> | null;
  const out: string[] = [];
  if (data && typeof data === "object") {
    for (const [k, v] of Object.entries(data)) {
      if (k === "questions" && Array.isArray(v)) {
        v.forEach((qe, i) => {
          if (qe && typeof qe === "object") for (const msg of Object.values(qe).flat(2)) out.push(`Вопрос ${i + 1}: ${String(typeof msg === "object" ? JSON.stringify(msg) : msg)}`);
        });
      } else if (k !== "questions") {
        out.push(...([] as unknown[]).concat(v).flat(2).map(String));
      }
    }
  }
  return out.length ? out : [e.message];
}
