import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { Page, PollSummary } from "../api/types";
import { Header } from "../components/Layout";
import { CodeForm, QrScanner } from "../components/CodeModal";
import { FinishedRow, PopularCard } from "../components/PollCards";
import { IconArrow, IconPlus, IconQr } from "../components/Icons";
import { useNavigate } from "react-router-dom";
import { Spinner } from "../components/Misc";

export default function Home() {
  const [popular, setPopular] = useState<PollSummary[] | null>(null);
  const [finished, setFinished] = useState<PollSummary[] | null>(null);
  const [scan, setScan] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    api<Page<PollSummary>>("/polls?status=active&sort=popular&limit=8").then((p) => setPopular(p.items)).catch(() => setPopular([]));
    api<Page<PollSummary>>("/polls?status=finished&sort=new&limit=4").then((p) => setFinished(p.items)).catch(() => setFinished([]));
  }, []);
  return (
    <main className="page">
      <Header />
      <section className="card card--hero" style={{ borderRadius: 24, gap: 12 }}>
        <h1 className="title-xl">Пройти опрос по коду</h1>
        <CodeForm />
        {scan ? (
          <QrScanner onCode={(c) => navigate(`/p/${c}`)} />
        ) : (
          <button className="btn" onClick={() => setScan(true)} style={{ minHeight: 48, border: "1px solid var(--hero-muted)", background: "transparent", color: "var(--hero-text)", fontWeight: 600, fontSize: 15 }}>
            <IconQr />
            Сканировать QR-код
          </button>
        )}
      </section>
      <Link to="/create" className="card" style={{ flexDirection: "row", alignItems: "center", gap: 12, textDecoration: "none", padding: "16px 18px" }}>
        <span style={{ width: 44, height: 44, borderRadius: 14, background: "var(--accent)", color: "var(--on-accent)", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
          <IconPlus />
        </span>
        <span className="spacer" style={{ fontSize: 17, fontWeight: 800 }}>Создать свой опрос</span>
        <span className="muted">
          <IconArrow />
        </span>
      </Link>
      <div className="section-head">
        <h2>Популярное сейчас</h2>
        <Link to="/polls?status=active&sort=popular">Все</Link>
      </div>
      {popular === null ? <Spinner /> : popular.length === 0 ? <p className="notice">Активных опросов пока нет — создайте первый!</p> : (
        <div className="hscroll" style={{ marginRight: -14, paddingRight: 14 }}>
          {popular.map((p) => <PopularCard key={p.id} poll={p} />)}
        </div>
      )}
      <div className="section-head">
        <h2>Недавно завершились</h2>
        <Link to="/polls?status=finished">Все</Link>
      </div>
      {finished === null ? <Spinner /> : finished.length === 0 ? <p className="notice">Завершённых опросов пока нет.</p> : finished.map((p) => <FinishedRow key={p.id} poll={p} />)}
    </main>
  );
}
