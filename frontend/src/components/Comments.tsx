import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { Comment, Page, PollDetail } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { buildTree } from "../lib/comments";
import { formatDate } from "../lib/format";
import { Avatar, UserLink } from "./Misc";
import { IconHeart } from "./Icons";
import { useToast } from "./Toast";
import { ReportModal } from "./ReportModal";

async function loadAll(slug: string) {
  const items: Comment[] = [];
  for (let offset = 0; ; offset += 100) {
    const page = await api<Page<Comment>>(`/polls/${slug}/comments?limit=100&offset=${offset}`);
    items.push(...page.items);
    if (!page.has_more) return items;
  }
}

function Composer({ placeholder, onSend, onCancel, initial = "" }: { placeholder: string; onSend: (t: string) => Promise<void>; onCancel?: () => void; initial?: string }) {
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setError("");
    try {
      await onSend(text.trim());
      setText("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось отправить.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={send} className="stack" style={{ gap: 6 }}>
      <textarea className="textarea" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} maxLength={1000} aria-label={placeholder} style={{ minHeight: 70 }} />
      {error && <p className="error">{error}</p>}
      <div className="row">
        <span className="muted small spacer">{text.length}/1000</span>
        {onCancel && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>
            Отмена
          </button>
        )}
        <button className="btn btn--primary btn--sm" disabled={busy || !text.trim()}>
          Опубликовать
        </button>
      </div>
    </form>
  );
}

export function Comments({ poll }: { poll: PollDetail }) {
  const { profile } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState<Comment[] | null>(null);
  const [error, setError] = useState("");
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [liked, setLiked] = useState<Record<number, boolean>>({});
  const [report, setReport] = useState<number | null>(null);

  const reload = useCallback(() => {
    loadAll(poll.slug)
      .then(setItems)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Не удалось загрузить комментарии."));
  }, [poll.slug]);
  useEffect(reload, [reload]);

  const open = poll.status === "active" && poll.comments_enabled;
  const isPollAuthor = profile?.id === poll.author.id;
  const post = async (text: string, parent_id?: number) => {
    const c = await api<Comment>(`/polls/${poll.slug}/comments`, { body: parent_id ? { text, parent_id } : { text } });
    setItems((prev) => [...(prev ?? []), c]);
    setReplyTo(null);
  };
  const edit = async (id: number, text: string) => {
    const c = await api<Comment>(`/comments/${id}`, { method: "PATCH", body: { text } });
    setItems((prev) => prev?.map((x) => (x.id === id ? c : x)) ?? null);
    setEditing(null);
  };
  const remove = async (id: number) => {
    if (!confirm("Удалить комментарий вместе с ответами?")) return;
    try {
      await api(`/comments/${id}`, { method: "DELETE" });
      reload();
      toast("Комментарий удалён");
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Не удалось удалить");
    }
  };
  const like = async (c: Comment) => {
    const on = !liked[c.id];
    try {
      const r = await api<{ liked: boolean; likes_count: number }>(`/comments/${c.id}/like`, { method: on ? "POST" : "DELETE" });
      setLiked({ ...liked, [c.id]: r.liked });
      setItems((prev) => prev?.map((x) => (x.id === c.id ? { ...x, likes_count: r.likes_count } : x)) ?? null);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Не удалось поставить лайк");
    }
  };

  const render = (c: Comment, isReply = false) => {
    const mine = profile?.id === c.author.id;
    return (
      <div className="comment" key={c.id} data-testid="comment">
        <Avatar user={c.author} />
        <div className="comment-body">
          <div className="row wrap" style={{ gap: 6 }}>
            <UserLink user={c.author} />
            <span className="muted small">{formatDate(c.created_at, true)}</span>
            {c.updated_at !== c.created_at && Math.abs(new Date(c.updated_at).getTime() - new Date(c.created_at).getTime()) > 1000 && <span className="muted small">· изменён</span>}
          </div>
          {editing === c.id ? (
            <Composer placeholder="Текст комментария" initial={c.text} onSend={(t) => edit(c.id, t)} onCancel={() => setEditing(null)} />
          ) : (
            <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{c.text}</p>
          )}
          <div className="comment-actions">
            <button onClick={() => (profile ? like(c) : toast("Войдите, чтобы ставить лайки"))} aria-pressed={!!liked[c.id]} disabled={mine || !open} aria-label={`Нравится, ${c.likes_count}`}>
              <span className="row" style={{ gap: 4 }}>
                <IconHeart filled={!!liked[c.id]} />
                {c.likes_count}
              </span>
            </button>
            {profile && open && !isReply && <button onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}>Ответить</button>}
            {mine && open && <button onClick={() => setEditing(c.id)}>Изменить</button>}
            {(mine || isPollAuthor) && <button onClick={() => remove(c.id)}>Удалить</button>}
            {profile && !mine && <button onClick={() => setReport(c.id)}>Пожаловаться</button>}
          </div>
          {replyTo === c.id && <Composer placeholder={`Ответ для @${c.author.nickname}`} onSend={(t) => post(t, c.id)} onCancel={() => setReplyTo(null)} />}
        </div>
      </div>
    );
  };

  const tree = items ? buildTree(items) : [];
  return (
    <section className="card" id="comments" aria-labelledby="comments-title">
      <h2 id="comments-title" style={{ fontSize: 16, fontWeight: 700 }}>
        Комментарии · {items?.length ?? "…"}
      </h2>
      {open ? (
        profile ? (
          <Composer placeholder="Написать комментарий" onSend={(t) => post(t)} />
        ) : (
          <p className="notice">
            <Link to="/login" state={{ back: `/p/${poll.slug}` }}>
              Войдите
            </Link>
            , чтобы комментировать.
          </p>
        )
      ) : (
        <p className="notice">{poll.status === "finished" ? "Опрос завершён — комментарии закрыты." : "Автор отключил комментарии."}</p>
      )}
      {error && <p className="error">{error}</p>}
      {items && tree.length === 0 && open && <p className="muted small">Пока никто не написал. Будьте первым!</p>}
      <div className="stack" style={{ gap: 16 }}>
        {tree.map((n) => (
          <div key={n.id} className="stack" style={{ gap: 12 }}>
            {render(n)}
            {n.replies.length > 0 && <div className="comment-replies">{n.replies.map((r) => render(r, true))}</div>}
          </div>
        ))}
      </div>
      {report !== null && <ReportModal target={{ comment_id: report }} onClose={() => setReport(null)} />}
    </section>
  );
}
