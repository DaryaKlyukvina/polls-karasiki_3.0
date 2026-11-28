import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, ApiError, isAbort } from "../api/client";
import type { Page, PollSummary } from "../api/types";
import { Header } from "../components/Layout";
import { PollListItem } from "../components/PollCards";
import { Spinner } from "../components/Misc";

const LIMIT = 10;

export default function Catalog() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "";
  const sort = params.get("sort") ?? "new";
  const q = params.get("q") ?? "";
  const [query, setQuery] = useState(q);
  const [items, setItems] = useState<PollSummary[] | null>(null);
  const [total, setTotal] = useState(0);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");

  // Смена фильтра или поиска отменяет ещё не пришедший ответ на прошлый запрос,
  // чтобы он не перезаписал свежий список.
  const abort = useRef<AbortController | null>(null);
  const load = async (offset: number) => {
    if (offset === 0) abort.current?.abort();
    const controller = offset === 0 ? new AbortController() : abort.current ?? new AbortController();
    abort.current = controller;
    const qs = new URLSearchParams({ limit: String(LIMIT), offset: String(offset), sort });
    if (status) qs.set("status", status);
    if (q) qs.set("q", q);
    try {
      const page = await api<Page<PollSummary>>(`/polls?${qs}`, { signal: controller.signal });
      setItems((prev) => (offset ? [...(prev ?? []), ...page.items] : page.items));
      setTotal(page.total);
      setMore(page.has_more);
    } catch (e) {
      if (isAbort(e)) return;
      setError(e instanceof ApiError ? e.message : "Ошибка загрузки");
    }
  };
  useEffect(() => {
    setItems(null);
    load(0);
    return () => abort.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, sort, q]);

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };
  return (
    <main className="page">
      <Header />
      <h1 className="title-xl" style={{ padding: "0 4px" }}>Все опросы</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          set("q", query.trim());
        }}
        className="row"
      >
        <input className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Найти опрос по названию" aria-label="Поиск опросов" />
        <button className="btn btn--primary btn--sm" style={{ minHeight: 48 }}>Найти</button>
      </form>
      <div className="row wrap" style={{ justifyContent: "space-between" }}>
        <div className="segmented" role="group" aria-label="Статус">
          {[["", "Все"], ["active", "Активные"], ["finished", "Завершённые"]].map(([v, l]) => (
            <button key={v} aria-pressed={status === v} onClick={() => set("status", v)}>{l}</button>
          ))}
        </div>
        <label className="row small muted">
          Сортировка
          <select className="select" style={{ minHeight: 40, width: "auto" }} value={sort} onChange={(e) => set("sort", e.target.value)}>
            <option value="new">сначала новые</option>
            <option value="popular">популярные</option>
          </select>
        </label>
      </div>
      {error && <p className="alert">{error}</p>}
      {items === null ? <Spinner /> : items.length === 0 ? <p className="notice">Ничего не найдено.</p> : (
        <>
          <p className="muted small" style={{ padding: "0 4px" }}>Найдено: {total}</p>
          {items.map((p) => <PollListItem key={p.id} poll={p} />)}
          {more && <button className="btn btn--secondary" onClick={() => load(items.length)}>Показать ещё</button>}
        </>
      )}
    </main>
  );
}
