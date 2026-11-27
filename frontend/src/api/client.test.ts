import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, errorText, fieldErrors, getTokens, refreshTokens, setTokens } from "./client";

const json = (status: number, body: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("разбор ошибок API", () => {
  it("берёт текст из detail", () => {
    expect(errorText({ detail: "Опрос завершён." }, 403)).toBe("Опрос завершён.");
  });
  it("разворачивает вложенные ошибки формы", () => {
    expect(errorText({ questions: [{ text: ["Обязательное поле."] }] }, 400)).toBe("Обязательное поле.");
    expect(fieldErrors({ nickname: ["Никнейм занят."], detail: "x" })).toEqual({ nickname: "Никнейм занят." });
  });
  it("даёт понятный текст по коду, если тела нет", () => {
    expect(errorText(null, 429)).toMatch(/Слишком много запросов/);
  });
});

describe("токены и обновление сессии", () => {
  beforeEach(() => setTokens({ access: "old-access", refresh: "old-refresh" }));
  afterEach(() => {
    vi.restoreAllMocks();
    setTokens(null);
  });

  it("параллельные обновления объединяются в один запрос", async () => {
    const fetchMock = vi.fn(async () => json(200, { access: "new-access", refresh: "new-refresh" }));
    const [a, b] = await Promise.all([refreshTokens(fetchMock as typeof fetch), refreshTokens(fetchMock as typeof fetch)]);
    expect(a && b).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getTokens()).toEqual({ access: "new-access", refresh: "new-refresh" });
  });

  it("неудачное обновление очищает токены", async () => {
    const fetchMock = vi.fn(async () => json(401, { detail: "Сессия истекла." }));
    expect(await refreshTokens(fetchMock as typeof fetch)).toBe(false);
    expect(getTokens()).toBeNull();
  });

  it("после 401 запрос повторяется с новым access", async () => {
    const calls: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      calls.push(`${url} ${auth}`);
      if (String(url).endsWith("/auth/refresh")) return json(200, { access: "fresh", refresh: "r2" });
      return auth === "Bearer fresh" ? json(200, { ok: true }) : json(401, { detail: "expired" });
    });
    await expect(api("/users/me")).resolves.toEqual({ ok: true });
    expect(calls).toEqual(["/api/users/me Bearer old-access", "/api/auth/refresh ", "/api/users/me Bearer fresh"]);
  });

  it("ошибка сервера превращается в ApiError с полями", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(json(409, { detail: "Почта или никнейм уже заняты." }));
    const err = (await api("/auth/register", { body: {}, auth: false }).catch((e) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(409);
    expect(err.message).toBe("Почта или никнейм уже заняты.");
  });

  it("вход и регистрация не отправляют токен", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(json(200, {}));
    await api("/auth/login", { body: { email: "a@b.c", password: "x" }, auth: false });
    expect(new Headers(spy.mock.calls[0][1]?.headers).get("Authorization")).toBeNull();
    expect(spy.mock.calls[0][1]?.credentials).toBe("include");
  });
});
