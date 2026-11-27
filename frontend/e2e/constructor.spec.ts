import { expect, test } from "@playwright/test";
import { apiPoll, apiRegister, useSession } from "./helpers";

test.describe("Конструктор и публикация", () => {
  test("пустую форму нельзя сохранить — показываются ошибки", async ({ page, request }) => {
    await useSession(page, await apiRegister(request, "cons"));
    await page.goto("/create");
    await page.getByTestId("save-draft").click();
    const errors = page.getByTestId("constructor-errors");
    await expect(errors).toContainText("Введите название опроса.");
    await expect(errors).toContainText("Вопрос 1: введите текст вопроса.");
  });

  test("анкета из трёх типов вопросов: черновик → публикация → QR и код", async ({ page, request }) => {
    await useSession(page, await apiRegister(request, "maker"));
    await page.goto("/create");
    await page.getByPlaceholder("Например, какой язык изучаем?").fill("Анкета факультатива");
    await page.getByLabel("Текст вопроса 1").fill("Какой язык?");
    await page.getByLabel("Вопрос 1, вариант 1").fill("Python");
    await page.getByLabel("Вопрос 1, вариант 2").fill("Go");
    await page.getByRole("button", { name: "Добавить вопрос" }).click();
    await page.getByLabel("Тип вопроса 2").selectOption("multiple");
    await page.getByLabel("Текст вопроса 2").fill("Какие темы?");
    await page.getByLabel("Вопрос 2, вариант 1").fill("Веб");
    await page.getByLabel("Вопрос 2, вариант 2").fill("ИИ");
    await page.getByTestId("constructor-question").nth(1).getByRole("button", { name: "Добавить вариант" }).click();
    await page.getByLabel("Вопрос 2, вариант 3").fill("Игры");
    await page.getByRole("button", { name: "Добавить вопрос" }).click();
    await page.getByLabel("Тип вопроса 3").selectOption("scale");
    await page.getByLabel("Текст вопроса 3").fill("Нагрузка?");
    await page.getByRole("button", { name: "Разрешить перепрохождение" }).or(page.getByLabel("Разрешить перепрохождение")).check();
    await page.getByTestId("save-draft").click();
    await expect(page.getByTestId("draft-panel")).toBeVisible();
    await expect(page.getByTestId("poll-status")).toHaveText("Черновик");
    await page.getByRole("button", { name: "Опубликовать" }).click();
    await page.getByRole("button", { name: "Опубликовать сейчас" }).click();
    await expect(page.getByTestId("poll-status")).toHaveText("Активен");
    await page.getByRole("button", { name: "QR и ссылка" }).click();
    const slug = page.url().split("/p/")[1];
    await expect(page.getByTestId("share-code")).toHaveText(slug);
    await expect(page.getByTestId("qr")).toBeVisible();
  });

  test("черновик можно отредактировать, чужой черновик недоступен", async ({ page, request, browser }) => {
    const author = await apiRegister(request, "drft");
    const poll = await apiPoll(request, author, { title: "Черновик А", publish: false });
    await useSession(page, author);
    await page.goto(`/p/${poll.slug}/edit`);
    await page.getByPlaceholder("Например, какой язык изучаем?").fill("Черновик Б");
    await page.getByTestId("save-draft").click();
    await expect(page.getByTestId("poll-title")).toHaveText("Черновик Б");
    const other = await browser.newPage();
    await useSession(other, await apiRegister(request, "spy"));
    await other.goto(`/p/${poll.slug}`);
    await expect(other.getByRole("heading", { name: "Опрос недоступен" })).toBeVisible();
    await other.close();
  });

  test("отложенная публикация показывает «Запланирован»", async ({ page, request }) => {
    const author = await apiRegister(request, "sched");
    const poll = await apiPoll(request, author, { publish: false });
    await useSession(page, author);
    await page.goto(`/p/${poll.slug}`);
    await page.getByRole("button", { name: "Опубликовать" }).click();
    const later = new Date(Date.now() + 2 * 86400_000);
    const pad = (n: number) => String(n).padStart(2, "0");
    await page.getByLabel("Или в заданное время").fill(`${later.getFullYear()}-${pad(later.getMonth() + 1)}-${pad(later.getDate())}T10:00`);
    await page.getByRole("button", { name: "Запланировать" }).click();
    await expect(page.getByTestId("draft-panel")).toContainText("Запланирован на");
  });
});
