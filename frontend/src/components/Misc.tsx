import { Link } from "react-router-dom";
import type { PublicUser } from "../api/types";

export const Spinner = () => <div className="spinner" role="status" aria-label="Загрузка" />;

export function Avatar({ user, size }: { user: Pick<PublicUser, "nickname" | "avatar_url">; size?: "lg" }) {
  const cls = `avatar${size === "lg" ? " avatar--lg" : ""}`;
  if (user.avatar_url) return <img className={cls} src={user.avatar_url} alt="" />;
  return (
    <span className={cls} aria-hidden="true">
      {user.nickname.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function UserLink({ user }: { user: PublicUser }) {
  return (
    <Link to={`/u/${user.id}`} style={{ fontWeight: 700, textDecoration: "none" }}>
      @{user.nickname}
    </Link>
  );
}

export function StateCard({ icon, tone, title, text, children }: { icon: React.ReactNode; tone: "lock" | "flag" | "retry"; title: string; text: string; children?: React.ReactNode }) {
  const tones = {
    lock: { background: "var(--tile-alt)", color: "var(--t1)" },
    flag: { background: "var(--hero)", color: "var(--hero-muted)" },
    retry: { background: "var(--chip-bg)", color: "var(--chip-text)" },
  };
  return (
    <section className="card" data-testid={`state-${tone}`}>
      <span style={{ width: 52, height: 52, borderRadius: 16, display: "flex", alignItems: "center", justifyContent: "center", ...tones[tone] }}>{icon}</span>
      <h2 className="title-l">{title}</h2>
      <p className="muted">{text}</p>
      {children && <div className="stack">{children}</div>}
    </section>
  );
}
