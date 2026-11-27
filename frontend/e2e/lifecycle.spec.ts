import { expect, test } from "@playwright/test";
import { apiPoll, apiRegister, apiVote, useSession } from "./helpers";

test.describe("Жизненный цикл опроса", () => {
  test("автор завершает опрос: голосовать и комментировать нельзя, итоги видны всем", async ({ page, request, browser }) => {
    const author = await apiRegister(request, "fin");
    const voter = await apiRegister(request, "finv");
    const poll = await apiPoll(request, author);
    await apiVote(request, voter, poll, 0);
    await useSession(page, author);
    await page.goto(`/p/${poll.slug}`);
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Завершить опрос" }).click();
    await expect(page.getByTestId("poll-status")).toHaveText("Завершён");
    const guest = await (await browser.newContext()).newPage();
    await guest.goto(`/p/${poll.slug}`);
    await expect(guest.getByTestId("poll-status")).toHaveText("Завершён");
    await expect(guest.getByRole("img", { name: "Python: 100%, голосов 1" })).toBeVisible();
    await expect(guest.getByText("Опрос завершён — комментарии закрыты.")).toBeVisible();
    await expect(guest.getByRole("button", { name: "Отправить" })).toHaveCount(0);
  });

  test("лимит голосов завершает опрос автоматически", async ({ page, request }) => {
    const author = await apiRegister(request, "lim");
    const poll = await apiPoll(request, author, { max_votes: 1 });
    await page.goto(`/p/${poll.slug}`);
    await page.getByRole("button", { name: "Python" }).click();
    await page.getByRole("button", { name: "Отправить" }).click();
    await page.reload();
    await expect(page.getByTestId("poll-status")).toHaveText("Завершён");
  });

  test("экспорт CSV скачивает файл с результатами", async ({ page, request }) => {
    const author = await apiRegister(request, "exp");
    const poll = await apiPoll(request, author, { title: "Опрос для экспорта" });
    await apiVote(request, null, poll, 1);
    await useSession(page, author);
    await page.goto(`/p/${poll.slug}`);
    const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "CSV" }).click()]);
    expect(file.suggestedFilename()).toMatch(/\.csv$/);
    const text = await (await file.createReadStream()).toArray().then((c) => Buffer.concat(c).toString("utf8"));
    expect(text).toContain("Какой язык изучаем?");
    expect(text).toContain("Go");
  });

  test("опрос «по ссылке» не виден в каталоге, но открывается по коду; поиск находит публичный", async ({ page, request }) => {
    const author = await apiRegister(request, "cat");
    const mark = Date.now().toString(36);
    const hidden = await apiPoll(request, author, { title: `Скрытый ${mark}`, visibility: "link" });
    await apiPoll(request, author, { title: `Публичный ${mark}` });
    await page.goto(`/polls?q=${mark}`);
    await expect(page.getByTestId("poll-item")).toHaveCount(1);
    await expect(page.getByTestId("poll-item")).toContainText(`Публичный ${mark}`);
    await page.goto(`/p/${hidden.slug}`);
    await expect(page.getByTestId("poll-title")).toHaveText(`Скрытый ${mark}`);
  });
});
