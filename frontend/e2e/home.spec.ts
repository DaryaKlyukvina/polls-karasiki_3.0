import { expect, test } from "@playwright/test";
import { apiPoll, apiRegister, apiVote } from "./helpers";

test.describe("Главная", () => {
  test("вход по коду: неверный код — подсказка, верный — страница опроса", async ({ page, request }) => {
    const author = await apiRegister(request, "home");
    const poll = await apiPoll(request, author, { title: "Опрос для входа по коду" });
    await page.goto("/");
    await page.getByLabel("Код опроса").first().fill("abc");
    await page.getByRole("button", { name: "Открыть опрос" }).first().click();
    await expect(page.getByText(/8 латинских букв/)).toBeVisible();
    await page.getByLabel("Код опроса").first().fill(poll.slug);
    await page.getByRole("button", { name: "Открыть опрос" }).first().click();
    await expect(page).toHaveURL(`/p/${poll.slug}`);
    await expect(page.getByTestId("poll-title")).toHaveText("Опрос для входа по коду");
  });

  test("код можно ввести ссылкой из нижнего меню «Код»", async ({ page, request }) => {
    const author = await apiRegister(request, "tab");
    const poll = await apiPoll(request, author);
    await page.goto("/");
    await page.getByRole("button", { name: "Код", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Код опроса").fill(`http://localhost:5173/p/${poll.slug}`);
    await dialog.getByRole("button", { name: "Открыть опрос" }).click();
    await expect(page).toHaveURL(`/p/${poll.slug}`);
  });

  test("несуществующий код показывает «Опрос не найден»", async ({ page }) => {
    await page.goto("/p/NOPE0000");
    await expect(page.getByRole("heading", { name: "Опрос не найден" })).toBeVisible();
  });

  test("популярные опросы без итогов, у завершённого опроса из одного вопроса — итог", async ({ page, request }) => {
    const author = await apiRegister(request, "pop");
    const voter = await apiRegister(request, "popv");
    const finished = await apiPoll(request, author, { title: `Итоговый ${Date.now()}` });
    await apiVote(request, voter, finished, 1);
    await request.post(`/api/polls/${finished.slug}/close`, { headers: { Authorization: `Bearer ${author.access}` } });
    await page.goto("/");
    const row = page.getByTestId("finished-row").filter({ hasText: finished.title });
    await expect(row).toContainText("Итог: Go · 100%");
    await expect(page.getByTestId("popular-card").first()).not.toContainText("Итог");
  });
});
