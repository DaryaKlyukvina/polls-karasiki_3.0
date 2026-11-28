import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api, ApiError, isAbort, setTokens } from "../api/client";
import type { Page, PollSummary, Profile as ProfileT, PublicUser, Tokens, WarningItem } from "../api/types";
import { isStaff, useAuth } from "../auth/AuthContext";
import { Header } from "../components/Layout";
import { Avatar, Spinner } from "../components/Misc";
import { PollListItem } from "../components/PollCards";
import { useToast } from "../components/Toast";
import { formatDate } from "../lib/format";

type Tab = "polls" | "responses" | "warnings" | "settings";

export default function Profile() {
  const { profile, logout } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") as Tab) || "polls";
  if (!profile) return null;
  const tabs: [Tab, string][] = [
    ["polls", "Мои опросы"],
    ["responses", "Пройденные"],
    ["warnings", `Предупреждения${profile.warnings_count ? ` · ${profile.warnings_count}` : ""}`],
    ["settings", "Настройки"],
  ];
  return (
    <main className="page">
      <Header />
      <section className="card" style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <Avatar user={profile} size="lg" />
        <div className="stack spacer" style={{ gap: 2 }}>
          <h1 className="title-l" data-testid="profile-nickname">@{profile.nickname}</h1>
          <span className="muted small">{profile.email}</span>
          <span className="muted small">
            {profile.role === "admin" ? "Администратор" : profile.role === "moderator" ? "Модератор" : "Пользователь"} · опросов: {profile.polls_count}
          </span>
        </div>
      </section>
      {isStaff(profile) && (
        <div className="grid-2">
          <Link to="/moderation" className="btn btn--secondary">
            Модерация
          </Link>
          {profile.role === "admin" && (
            <Link to="/admin/users" className="btn btn--secondary">
              Пользователи
            </Link>
          )}
        </div>
      )}
      <div className="segmented" role="tablist" aria-label="Разделы профиля">
        {tabs.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} aria-pressed={tab === k} onClick={() => setParams({ tab: k }, { replace: true })}>
            {l}
          </button>
        ))}
      </div>
      {tab === "polls" && <MyPolls />}
      {tab === "responses" && <PollFeed path="/users/me/responses" empty="Вы ещё не проходили опросы." />}
      {tab === "warnings" && <Warnings />}
      {tab === "settings" && <Settings profile={profile} onLogout={logout} />}
    </main>
  );
}

function MyPolls() {
  const [status, setStatus] = useState("");
  return (
    <div className="stack">
      <div className="segmented" role="group" aria-label="Статус опросов">
        {[["", "Все"], ["draft", "Черновики"], ["active", "Активные"], ["finished", "Завершённые"]].map(([v, l]) => (
          <button key={v} aria-pressed={status === v} onClick={() => setStatus(v)}>
            {l}
          </button>
        ))}
      </div>
      <PollFeed path={`/users/me/polls${status ? `?status=${status}` : ""}`} empty="Здесь появятся ваши опросы." create />
    </div>
  );
}

export function PollFeed({ path, empty, create }: { path: string; empty: string; create?: boolean }) {
  const [items, setItems] = useState<PollSummary[] | null>(null);
  const [more, setMore] = useState(false);
  const signal = useRef<AbortSignal | undefined>(undefined);
  const load = async (offset: number) => {
    const sep = path.includes("?") ? "&" : "?";
    const p = await api<Page<PollSummary>>(`${path}${sep}limit=10&offset=${offset}`, { signal: signal.current });
    setItems((prev) => (offset ? [...(prev ?? []), ...p.items] : p.items));
    setMore(p.has_more);
  };
  useEffect(() => {
    // Переключение вкладки профиля отменяет загрузку прошлой ленты.
    const controller = new AbortController();
    signal.current = controller.signal;
    setItems(null);
    load(0).catch((e) => !isAbort(e) && setItems([]));
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  if (items === null) return <Spinner />;
  if (!items.length)
    return (
      <div className="notice stack">
        {empty}
        {create && (
          <Link className="btn btn--primary btn--sm" to="/create">
            Создать опрос
          </Link>
        )}
      </div>
    );
  return (
    <>
      {items.map((p) => (
        <PollListItem key={p.id} poll={p} />
      ))}
      {more && (
        <button className="btn btn--secondary" onClick={() => load(items.length)}>
          Показать ещё
        </button>
      )}
    </>
  );
}

function Warnings() {
  const [items, setItems] = useState<WarningItem[] | null>(null);
  useEffect(() => {
    api<Page<WarningItem>>("/users/me/warnings?limit=100").then((p) => setItems(p.items));
  }, []);
  if (!items) return <Spinner />;
  if (!items.length) return <p className="notice">Предупреждений нет — так держать!</p>;
  return (
    <div className="stack">
      <p className="notice">Три предупреждения подряд приводят к автоматической блокировке.</p>
      {items.map((w) => (
        <div className="card" key={w.id}>
          <span className="muted small">{formatDate(w.created_at, true)}</span>
          <p>{w.reason}</p>
        </div>
      ))}
    </div>
  );
}

function Settings({ profile, onLogout }: { profile: ProfileT; onLogout: () => Promise<void> }) {
  const { setProfile } = useAuth();
  const toast = useToast();
  const [nick, setNick] = useState(profile.nickname);
  const [nickErr, setNickErr] = useState("");
  const [pw, setPw] = useState({ old_password: "", new_password: "", new_password_confirm: "" });
  const [pwErr, setPwErr] = useState<Record<string, string>>({});
  const file = useRef<HTMLInputElement>(null);

  const saveNick = async (e: React.FormEvent) => {
    e.preventDefault();
    setNickErr("");
    try {
      setProfile(await api<ProfileT>("/users/me", { method: "PATCH", body: { nickname: nick.trim() } }));
      toast("Никнейм изменён");
    } catch (err) {
      setNickErr(err instanceof ApiError ? err.fields.nickname ?? err.message : "Ошибка");
    }
  };
  const upload = async (f: File) => {
    const form = new FormData();
    form.append("avatar", f);
    try {
      setProfile(await api<ProfileT>("/users/me/avatar", { form }));
      toast("Аватар обновлён");
    } catch (err) {
      toast(err instanceof ApiError ? err.message : "Не удалось загрузить");
    }
  };
  const removeAvatar = async () => {
    await api("/users/me/avatar", { method: "DELETE" });
    setProfile({ ...profile, avatar_url: null });
  };
  const changePw = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwErr({});
    try {
      setTokens(await api<Tokens>("/users/me/password", { body: pw }));
      setPw({ old_password: "", new_password: "", new_password_confirm: "" });
      toast("Пароль изменён, другие устройства вышли из аккаунта");
    } catch (err) {
      if (err instanceof ApiError) setPwErr(Object.keys(err.fields).length ? err.fields : { new_password: err.message });
    }
  };
  const pwField = (k: keyof typeof pw, label: string) => (
    <label className="field">
      <span>{label}</span>
      <input className="input" type="password" value={pw[k]} onChange={(e) => setPw({ ...pw, [k]: e.target.value })} required autoComplete={k === "old_password" ? "current-password" : "new-password"} />
      {pwErr[k] && <span className="error">{pwErr[k]}</span>}
    </label>
  );
  return (
    <div className="stack">
      <section className="card">
        <h2 style={{ fontSize: 16, fontWeight: 700 }}>Аватар</h2>
        <div className="row wrap">
          <Avatar user={profile} size="lg" />
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} aria-label="Файл аватара" />
          <button className="btn btn--ghost btn--sm" onClick={() => file.current?.click()}>
            Загрузить
          </button>
          {profile.avatar_url && (
            <button className="btn btn--ghost btn--sm" onClick={removeAvatar}>
              Удалить
            </button>
          )}
        </div>
        <p className="muted small">JPG, PNG или WebP до 5 МБ.</p>
      </section>
      <form className="card" onSubmit={saveNick}>
        <label className="field">
          <span>Никнейм</span>
          <input className="input" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={32} required />
          {nickErr && <span className="error">{nickErr}</span>}
        </label>
        <button className="btn btn--secondary btn--sm" disabled={nick.trim() === profile.nickname}>
          Сохранить никнейм
        </button>
      </form>
      <form className="card" onSubmit={changePw}>
        <h2 style={{ fontSize: 16, fontWeight: 700 }}>Смена пароля</h2>
        {pwField("old_password", "Текущий пароль")}
        {pwField("new_password", "Новый пароль")}
        {pwField("new_password_confirm", "Повторите новый пароль")}
        <button className="btn btn--secondary btn--sm">Сменить пароль</button>
      </form>
      <button className="btn btn--danger" onClick={onLogout} data-testid="logout">
        Выйти из аккаунта
      </button>
    </div>
  );
}

export function PublicUserPage() {
  const { id } = useParams();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<PublicUser>(`/users/${id}`)
      .then(setUser)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Ошибка"));
  }, [id]);
  return (
    <main className="page">
      <Header />
      {error && <p className="alert">{error}</p>}
      {user && (
        <>
          <section className="card" style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <Avatar user={user} size="lg" />
            <div className="stack" style={{ gap: 2 }}>
              <h1 className="title-l">@{user.nickname}</h1>
              <span className="muted small">с нами с {formatDate(user.created_at)}</span>
            </div>
          </section>
          <h2 className="section-head" style={{ fontSize: 18, fontWeight: 800 }}>
            Опросы автора
          </h2>
          <PollFeed path={`/users/${user.id}/polls`} empty="У автора нет публичных опросов." />
        </>
      )}
    </main>
  );
}
