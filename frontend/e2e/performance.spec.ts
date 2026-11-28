import { expect, test } from "@playwright/test";
import { apiPoll, apiRegister, useSession } from "./helpers";

// Проверки после оптимизации фронтенда: тяжёлые библиотеки и страницы грузятся только по требованию.

test("главная не загружает сканер и генератор QR", async ({ page }) => {
  const urls: string[] = [];
  page.on("request", (r) => urls.push(r.url().toLowerCase()));
  await page.goto("/");
  await expect(page.getByText("Популярное").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(urls.some((u) => u.includes("jsqr"))).toBe(false);
  expect(urls.some((u) => u.includes("qrcode"))).toBe(false);
  expect(urls.some((u) => u.includes("/pages/constructor") || u.includes("constructor-"))).toBe(false);
});

test("страницы, загружаемые отдельно, открываются по прямой ссылке", async ({ page }) => {
  for (const [path, text] of [
    ["/polls", "Все опросы"],
    ["/login", "Войти"],
    ["/register", "Регистрация"],
    ["/nope-404", "Страница не найдена"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByText(text).first()).toBeVisible();
    await expect(page.locator(".tabbar")).toBeVisible();
  }
});

test("окно «Поделиться» подгружает генератор QR и показывает код", async ({ page, request }) => {
  const owner = await apiRegister(request, "perf");
  const poll = await apiPoll(request, owner);
  await useSession(page, owner);
  const qrLoads: string[] = [];
  page.on("request", (r) => r.url().toLowerCase().includes("qrcode") && qrLoads.push(r.url()));
  await page.goto(`/p/${poll.slug}`);
  await expect(page.getByTestId("poll-status")).toHaveText("Активен");
  expect(qrLoads).toHaveLength(0);
  await page.getByRole("button", { name: "QR и ссылка" }).click();
  await expect(page.getByTestId("qr")).toBeVisible();
  expect(qrLoads.length).toBeGreaterThan(0);
});
