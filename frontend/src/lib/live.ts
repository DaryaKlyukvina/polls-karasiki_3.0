import { useEffect, useRef, useState } from "react";
import { api, getTokens, refreshTokens } from "../api/client";
import type { Results } from "../api/types";

/**
 * Живые результаты: HTTP → WebSocket → повторный HTTP (чтобы не пропустить голос между ними).
 * Если WebSocket недоступен — опрос GET /results раз в 3 секунды.
 */
export function useLiveResults(slug: string, enabled: boolean, onStatus?: () => void) {
  const [results, setResults] = useState<Results | null>(null);
  const [mode, setMode] = useState<"ws" | "poll" | "off">("off");
  const statusRef = useRef(onStatus);
  statusRef.current = onStatus;

  useEffect(() => {
    if (!enabled) return;
    let closed = false;
    let socket: WebSocket | null = null;
    let timer = 0;
    let retried = false;
    const fetchResults = () =>
      api<Results>(`/polls/${slug}/results`)
        .then((r) => !closed && setResults(r))
        .catch(() => {});
    // Запасной опрос сервера раз в 3 с, но не в фоновой вкладке: там запросы никто не увидит.
    const pollTick = () => {
      if (!document.hidden) fetchResults();
    };
    const startPolling = () => {
      if (closed || timer) return;
      setMode("poll");
      timer = window.setInterval(pollTick, 3000);
    };
    // Вернулись на вкладку — сразу подтягиваем свежие цифры, не дожидаясь следующего тика.
    const onVisible = () => {
      if (!document.hidden && timer) fetchResults();
    };
    document.addEventListener("visibilitychange", onVisible);
    const connect = () => {
      const proto = location.protocol === "https:" ? "wss" : "ws";
      const t = getTokens();
      try {
        socket = new WebSocket(`${proto}://${location.host}/ws/polls/${slug}/`, t ? ["polls", `bearer.${t.access}`] : undefined);
      } catch {
        startPolling();
        return;
      }
      socket.onopen = () => {
        setMode("ws");
        fetchResults();
      };
      socket.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg.event === "results_updated") setResults(msg.data as Results);
          if (msg.event === "status_changed" || msg.event === "deleted") statusRef.current?.();
        } catch {
          /* неизвестное сообщение */
        }
      };
      socket.onclose = async (e) => {
        if (closed) return;
        // 4403 — истёк access или сессия закрыта: обновим токены и подключимся заново один раз.
        if (e.code === 4403 && !retried && getTokens()) {
          retried = true;
          if (await refreshTokens()) return connect();
        }
        startPolling();
      };
    };
    fetchResults().then(connect);
    return () => {
      closed = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      socket?.close();
      setMode("off");
    };
  }, [slug, enabled]);

  return { results, setResults, mode };
}
