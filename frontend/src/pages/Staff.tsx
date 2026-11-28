import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError, isAbort } from "../api/client";
import type { BanItem, Page, Profile, Report, WarningItem } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { Header } from "../components/Layout";
import { Modal } from "../components/Modal";
import { Avatar, Spinner } from "../components/Misc";
import { useToast } from "../components/Toast";
import { formatDate } from "../lib/format";

const REPORT_STATUS: Record<string, string> = { new: "Новые", accepted: "Принятые", rejected: "Отклонённые" };

/** Модерация: жалобы, удаление с предупреждением. */
export function Moderation() {
  const [status, setStatus] = useState("new");
  const [items, setItems] = useState<Report[] | null>(null);
  const [active, setActive] = useState<Report | null>(null);
  const toast = useToast();
  const load = useCallback(() => {
    setItems(null);
    // При переключении вкладки статуса прошлый запрос отменяется и не перезапишет список.
    const controller = new AbortController();
    api<Page<Report>>(`/moderation/reports?status=${status}&limit=100`, { signal: controller.signal })
      .then((p) => setItems(p.items))
      .catch((e) => !isAbort(e) && setItems([]));
    return () => controller.abort();
  }, [status]);
  useEffect(load, [load]);

  const reject = async (r: Report) => {
    await api(`/moderation/reports/${r.id}`, { method: "PATCH", body: { status: "rejected" } });
    toast("Жалоба отклонена");
    load();
  };
  return (
    <main className="page">
      <Header />
      <h1 className="title-xl" style={{ padding: "0 4px" }}>Модерация</h1>
      <div className="segmented" role="group" aria-label="Статус жалоб">
        {Object.entries(REPORT_STATUS).map(([k, l]) => (
          <button key={k} aria-pressed={status === k} onClick={() => setStatus(k)}>
            {l}
          </button>
        ))}
      </div>
      {items === null ? (
        <Spinner />
      ) : items.length === 0 ? (
        <p className="notice">Жалоб нет.</p>
      ) : (
        items.map((r) => (
          <section className="card" key={r.id} data-testid="report">
            <div className="row wrap" style={{ gap: 6 }}>
              <span className="chip chip--warn">{r.comment_id ? "Комментарий" : "Опрос"}</span>
              <span className="muted small">
                от @{r.reporter.nickname} · {formatDate(r.created_at, true)}
              </span>
            </div>
            <p style={{ fontWeight: 700 }}>Причина: {r.reason}</p>
            {r.comment_text && <blockquote style={{ margin: 0, padding: "8px 12px", borderLeft: "3px solid var(--border)", background: "var(--field)", borderRadius: 8 }}>{r.comment_text}</blockquote>}
            <p className="small muted">
              Опрос: <Link to={`/p/${r.poll_slug}`}>{r.poll_title}</Link> · автор {r.comment_id ? "комментария" : "опроса"}: @{r.target_user.nickname}
            </p>
            {r.status === "new" && (
              <div className="grid-2">
                <button className="btn btn--danger btn--sm" onClick={() => setActive(r)}>
                  Удалить
                </button>
                <button className="btn btn--ghost btn--sm" onClick={() => reject(r)}>
                  Отклонить
                </button>
              </div>
            )}
          </section>
        ))
      )}
      {active && (
        <DeleteModal
          report={active}
          onClose={() => setActive(null)}
          onDone={() => {
            setActive(null);
            load();
          }}
        />
      )}
    </main>
  );
}

function DeleteModal({ report, onClose, onDone }: { report: Report; onClose: () => void; onDone: () => void }) {
  const [violation, setViolation] = useState(true);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const toast = useToast();
  const submit = async () => {
    setError("");
    try {
      const path = report.comment_id ? `/moderation/comments/${report.comment_id}/delete` : `/moderation/polls/${report.poll_slug}/delete`;
      // Сначала отмечаем жалобу: после удаления объекта она удалится каскадно вместе с ним.
      await api(`/moderation/reports/${report.id}`, { method: "PATCH", body: { status: "accepted" } });
      await api(path, { body: violation ? { is_violation: true, comment } : { is_violation: false } });
      toast(violation ? "Удалено, автор получил предупреждение" : "Удалено");
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Не удалось удалить");
    }
  };
  return (
    <Modal title={report.comment_id ? "Удалить комментарий" : "Удалить опрос"} onClose={onClose}>
      <label className="check">
        <input type="checkbox" checked={violation} onChange={(e) => setViolation(e.target.checked)} /> Нарушает правила — выдать предупреждение автору
      </label>
      {violation && (
        <label className="field">
          <span>Текст предупреждения</span>
          <textarea className="textarea" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} />
        </label>
      )}
      {error && <p className="alert">{error}</p>}
      <button className="btn btn--danger" onClick={submit} disabled={violation && !comment.trim()}>
        Удалить
      </button>
    </Modal>
  );
}

const FILTERS: [string, string][] = [
  ["all", "Все"],
  ["users", "Пользователи"],
  ["moderators", "Модераторы"],
  ["admins", "Админы"],
  ["banned", "Заблокированные"],
];

/** Администрирование: роли, блокировки, предупреждения. */
export function AdminUsers() {
  const { profile: me } = useAuth();
  const toast = useToast();
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Profile[] | null>(null);
  const [open, setOpen] = useState<Profile | null>(null);
  const load = useCallback(() => {
    setItems(null);
    // Поиск или смена фильтра отменяет прошлый запрос: медленный ответ без поиска
    // не должен прийти позже и подменить найденных пользователей.
    const controller = new AbortController();
    api<Page<Profile>>(`/admin/users?status=${filter}&limit=100${query ? `&q=${encodeURIComponent(query)}` : ""}`, { signal: controller.signal })
      .then((p) => setItems(p.items))
      .catch((e) => !isAbort(e) && setItems([]));
    return () => controller.abort();
  }, [filter, query]);
  useEffect(load, [load]);

  const replace = (u: Profile) => setItems((prev) => prev?.map((x) => (x.id === u.id ? u : x)) ?? null);
  const act = async (fn: () => Promise<Profile>, msg: string) => {
    try {
      replace(await fn());
      toast(msg);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Ошибка");
    }
  };
  return (
    <main className="page page--wide">
      <Header />
      <h1 className="title-xl" style={{ padding: "0 4px" }}>Пользователи</h1>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(q.trim());
        }}
      >
        <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Почта или никнейм" aria-label="Поиск пользователей" />
        <button className="btn btn--primary btn--sm" style={{ minHeight: 48 }}>
          Найти
        </button>
      </form>
      <div className="segmented" role="group" aria-label="Фильтр">
        {FILTERS.map(([k, l]) => (
          <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>
            {l}
          </button>
        ))}
      </div>
      {items === null ? (
        <Spinner />
      ) : (
        <div className="card table-box" style={{ padding: 8 }}>
          <table className="table" data-testid="users-table">
            <thead>
              <tr>
                <th>Пользователь</th>
                <th>Роль</th>
                <th>Статус</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {items.map((u) => (
                <tr key={u.id} data-testid={`user-${u.nickname}`}>
                  <td>
                    <div className="row">
                      <Avatar user={u} />
                      <div className="stack" style={{ gap: 0 }}>
                        <b>@{u.nickname}</b>
                        <span className="muted small">{u.email}</span>
                      </div>
                    </div>
                  </td>
                  <td>{u.role === "admin" ? "Администратор" : u.role === "moderator" ? "Модератор" : "Пользователь"}</td>
                  <td>{u.is_banned ? <span className="chip chip--warn">заблокирован</span> : <span className="chip chip--ok">активен</span>}{u.warnings_count > 0 && <div className="muted small">предупреждений: {u.warnings_count}</div>}</td>
                  <td>
                    <div className="row wrap" style={{ gap: 6 }}>
                      {u.role !== "admin" && (
                        <button className="btn btn--ghost btn--sm" onClick={() => act(() => api<Profile>(`/admin/users/${u.id}/role`, { method: "PATCH", body: { role: u.role === "moderator" ? "user" : "moderator" } }), "Роль изменена")}>
                          {u.role === "moderator" ? "Снять модератора" : "Сделать модератором"}
                        </button>
                      )}
                      {u.id !== me?.id && u.role !== "admin" && (u.is_banned ? (
                        <button className="btn btn--ghost btn--sm" onClick={() => act(() => api<Profile>(`/admin/users/${u.id}/unban`, { method: "POST" }), "Пользователь разблокирован")}>
                          Разблокировать
                        </button>
                      ) : (
                        <button className="btn btn--danger btn--sm" onClick={() => act(() => api<Profile>(`/admin/users/${u.id}/ban`, { body: { reason: prompt("Причина блокировки (необязательно)") || null } }), "Пользователь заблокирован")}>
                          Заблокировать
                        </button>
                      ))}
                      <button className="btn btn--ghost btn--sm" onClick={() => setOpen(u)}>
                        История
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {open && (
        <UserHistory
          user={open}
          onClose={() => {
            setOpen(null);
            load();
          }}
        />
      )}
    </main>
  );
}

function UserHistory({ user, onClose }: { user: Profile; onClose: () => void }) {
  const [warnings, setWarnings] = useState<WarningItem[] | null>(null);
  const [bans, setBans] = useState<BanItem[] | null>(null);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState("");
  const load = useCallback(() => {
    api<Page<WarningItem>>(`/moderation/users/${user.id}/warnings?limit=100`).then((p) => setWarnings(p.items));
    api<Page<BanItem>>(`/admin/users/${user.id}/bans?limit=100`).then((p) => setBans(p.items));
  }, [user.id]);
  useEffect(load, [load]);
  const warn = async () => {
    try {
      const r = await api<{ warnings_count: number; auto_banned: boolean }>(`/moderation/users/${user.id}/warnings`, { body: { reason } });
      setMsg(r.auto_banned ? "Третье предупреждение — пользователь заблокирован автоматически." : `Предупреждений: ${r.warnings_count}`);
      setReason("");
      load();
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : "Ошибка");
    }
  };
  const revoke = async (id: number) => {
    await api(`/moderation/warnings/${id}`, { method: "DELETE" });
    load();
  };
  return (
    <Modal title={`@${user.nickname}`} onClose={onClose}>
      <section className="card">
        <h3 style={{ fontSize: 15 }}>Предупреждения</h3>
        {!warnings ? <Spinner /> : warnings.length === 0 ? <p className="muted small">Нет</p> : warnings.map((w) => (
          <div className="row" key={w.id}>
            <span className="spacer small">
              {formatDate(w.created_at, true)} — {w.reason}
            </span>
            <button className="btn btn--ghost btn--sm" onClick={() => revoke(w.id)}>
              Отозвать
            </button>
          </div>
        ))}
        <div className="row">
          <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Причина предупреждения" aria-label="Причина предупреждения" />
          <button className="btn btn--secondary btn--sm" style={{ minHeight: 48 }} disabled={!reason.trim()} onClick={warn}>
            Выдать
          </button>
        </div>
        {msg && <p className="notice small">{msg}</p>}
      </section>
      <section className="card">
        <h3 style={{ fontSize: 15 }}>Блокировки</h3>
        {!bans ? <Spinner /> : bans.length === 0 ? <p className="muted small">Не было</p> : bans.map((b) => (
          <p className="small" key={b.id}>
            {[formatDate(b.banned_at, true), b.is_auto ? "автоматически" : "вручную", b.reason, b.unbanned_at ? `снята ${formatDate(b.unbanned_at, true)}` : "действует"].filter(Boolean).join(" · ")}
          </p>
        ))}
      </section>
    </Modal>
  );
}
