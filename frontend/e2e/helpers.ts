import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const PASSWORD = "Karasiki-Test-2026!";
export const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "Demo-Polls-2026!";
export const DEMO = {
  moderator: "demo.moderator@example.test",
  admin: "demo.admin@example.test",
};

let counter = 0;
export function uniq(prefix = "t") {
  counter += 1;
  return `${prefix}${Date.now().toString(36)}${counter}${Math.floor(Math.random() * 1e4)}`.slice(0, 28);
}

export interface TestUser {
  email: string;
  nickname: string;
  access: string;
  refresh: string;
  id: number;
}

/** Регистрация через API (быстрая подготовка данных). */
export async function apiRegister(request: APIRequestContext, prefix = "u"): Promise<TestUser> {
  const nickname = uniq(prefix);
  const email = `${nickname}@e2e.test`;
  const r = await request.post("/api/auth/register", { data: { email, nickname, password: PASSWORD, password_confirm: PASSWORD } });
  expect(r.status(), await r.text()).toBe(201);
  const body = await r.json();
  return { email, nickname, access: body.access, refresh: body.refresh, id: body.profile.id };
}

export async function apiLogin(request: APIRequestContext, email: string, password = PASSWORD) {
  const r = await request.post("/api/auth/login", { data: { email, password } });
  expect(r.status(), await r.text()).toBe(200);
  const b = await r.json();
  return { email, nickname: b.profile.nickname, access: b.access, refresh: b.refresh, id: b.profile.id } as TestUser;
}

type Q = { text: string; type: "single" | "multiple" | "scale"; options?: string[]; min_choices?: number; max_choices?: number };

/** Создание и публикация опроса через API. */
export async function apiPoll(request: APIRequestContext, author: TestUser, opts: { title?: string; questions?: Q[]; publish?: boolean; [k: string]: unknown } = {}) {
  const { questions, publish = true, title, ...rest } = opts;
  const qs = (questions ?? [{ text: "Какой язык изучаем?", type: "single", options: ["Python", "Go"] }]).map((q) => ({
    text: q.text,
    type: q.type,
    ...(q.type === "multiple" ? { min_choices: q.min_choices ?? 1, max_choices: q.max_choices ?? 2 } : {}),
    ...(q.type !== "scale" ? { options: (q.options ?? []).map((text) => ({ text })) } : {}),
  }));
  const headers = { Authorization: `Bearer ${author.access}` };
  const r = await request.post("/api/polls", { headers, data: { title: title ?? `Опрос ${uniq("p")}`, questions: qs, ...rest } });
  expect(r.status(), await r.text()).toBe(201);
  const poll = await r.json();
  if (publish) {
    const p = await request.post(`/api/polls/${poll.slug}/publish`, { headers, data: {} });
    expect(p.status(), await p.text()).toBe(200);
  }
  return poll as { slug: string; title: string; questions: { id: number; options: { id: number; text: string }[] }[] };
}

export async function apiVote(request: APIRequestContext, user: TestUser | null, poll: { slug: string; questions: { id: number; options: { id: number }[] }[] }, optionIndex = 0) {
  const r = await request.post(`/api/polls/${poll.slug}/vote`, {
    headers: user ? { Authorization: `Bearer ${user.access}` } : {},
    data: { answers: poll.questions.map((q) => ({ question_id: q.id, option_ids: [q.options[optionIndex].id] })) },
  });
  expect(r.status(), await r.text()).toBe(200);
}

/** Вход через интерфейс. */
export async function uiLogin(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Почта").fill(email);
  await page.getByLabel("Пароль", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).not.toHaveURL(/\/login$/);
}

/** Подставить токены пользователя в браузер, не проходя форму входа. */
export async function useSession(page: Page, user: TestUser) {
  await page.addInitScript((t) => localStorage.setItem("polls.tokens", JSON.stringify(t)), { access: user.access, refresh: user.refresh });
}
