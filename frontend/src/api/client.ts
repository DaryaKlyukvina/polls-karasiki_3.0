// HTTP-клиент: JWT в заголовке, cookie гостя, единичное обновление refresh-токена.
import type { Tokens } from "./types";

export const API_BASE = "/api";
const STORAGE_KEY = "polls.tokens";

export class ApiError extends Error {
  status: number;
  data: unknown;
  constructor(status: number, data: unknown, message?: string) {
    super(message ?? errorText(data, status));
    this.status = status;
    this.data = data;
  }
  /** Ошибки по полям формы: {"nickname": ["..."]} → {"nickname": "..."} */
  get fields(): Record<string, string> {
    return fieldErrors(this.data);
  }
}

const STATUS_TEXT: Record<number, string> = {
  400: "Проверьте введённые данные.",
  401: "Нужно войти в аккаунт.",
  403: "Недостаточно прав для этого действия.",
  404: "Не найдено.",
  409: "Конфликт: действие уже выполнено или данные заняты.",
  429: "Слишком много запросов. Попробуйте чуть позже.",
};

export function flatten(value: unknown): string[] {
  if (value == null) return [];
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(flatten);
  if (typeof value === "object") return Object.values(value as object).flatMap(flatten);
  return [String(value)];
}

export function errorText(data: unknown, status = 0): string {
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const d = data as Record<string, unknown>;
    if (typeof d.detail === "string") return d.detail;
    const all = flatten(d);
    if (all.length) return all[0];
  }
  if (typeof data === "string" && data) return data;
  return STATUS_TEXT[status] ?? "Сервер недоступен. Попробуйте ещё раз.";
}

export function fieldErrors(data: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (data && typeof data === "object" && !Array.isArray(data)) {
    for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
      if (k === "detail") continue;
      const msgs = flatten(v);
      if (msgs.length) out[k] = msgs[0];
    }
  }
  return out;
}

// ---------------------------------------------------------------- токены
type Listener = (tokens: Tokens | null) => void;
let tokens: Tokens | null = readTokens();
const listeners = new Set<Listener>();

function readTokens(): Tokens | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  } catch {
    return null;
  }
}

export function getTokens() {
  return tokens;
}

export function setTokens(next: Tokens | null) {
  tokens = next;
  try {
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* приватный режим браузера */
  }
  listeners.forEach((l) => l(next));
}

export function onTokens(listener: Listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Параллельные 401 объединяются в один refresh: старый refresh действует ровно один раз.
let refreshing: Promise<boolean> | null = null;

export function refreshTokens(fetchImpl: typeof fetch = fetch): Promise<boolean> {
  if (!tokens?.refresh) return Promise.resolve(false);
  if (!refreshing) {
    const used = tokens.refresh;
    refreshing = (async () => {
      try {
        const r = await fetchImpl(`${API_BASE}/auth/refresh`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh: used }),
        });
        if (!r.ok) {
          if (tokens?.refresh === used) setTokens(null);
          return false;
        }
        setTokens((await r.json()) as Tokens);
        return true;
      } catch {
        return false;
      } finally {
        refreshing = null;
      }
    })();
  }
  return refreshing;
}

export interface RequestOptions {
  method?: string;
  body?: unknown;
  form?: FormData;
  auth?: boolean; // false — не отправлять токен (вход, регистрация)
  raw?: boolean; // вернуть Response (файлы)
  signal?: AbortSignal; // отмена запроса, ответ на который уже не нужен
}

/** Запрос отменён через AbortController — это не ошибка, показывать её не нужно. */
export const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError";

export async function api<T = unknown>(path: string, opts: RequestOptions = {}): Promise<T> {
  const doFetch = () => {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (opts.body !== undefined) headers["Content-Type"] = "application/json";
    if (opts.auth !== false && tokens?.access) headers.Authorization = `Bearer ${tokens.access}`;
    return fetch(`${API_BASE}${path}`, {
      method: opts.method ?? (opts.body !== undefined || opts.form ? "POST" : "GET"),
      credentials: "include",
      headers,
      body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
      signal: opts.signal,
    });
  };
  let response: Response;
  try {
    response = await doFetch();
  } catch (e) {
    if (isAbort(e)) throw e;
    throw new ApiError(0, null, "Сервер недоступен. Проверьте подключение.");
  }
  if (response.status === 401 && opts.auth !== false && tokens?.refresh) {
    if (await refreshTokens()) response = await doFetch();
  }
  if (!response.ok) {
    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      /* пустой ответ */
    }
    throw new ApiError(response.status, data);
  }
  if (opts.raw) return response as unknown as T;
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** Скачивание файла с заголовком Authorization (обычная ссылка его не передаст). */
export async function download(path: string, fallbackName: string) {
  const response = await api<Response>(path, { raw: true });
  const blob = await response.blob();
  const cd = response.headers.get("Content-Disposition") ?? "";
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
  const name = match ? decodeURIComponent(match[1]) : fallbackName;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return name;
}

export function mediaUrl(url: string | null | undefined) {
  if (!url) return null;
  return url.startsWith("http") ? url : url;
}
