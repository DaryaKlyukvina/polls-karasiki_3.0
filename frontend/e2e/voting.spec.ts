import { expect, test } from "@playwright/test";
import { apiPoll, apiRegister, apiVote, useSession } from "./helpers";

test.describe("Голосование", () => {
  test("гость проходит опрос из одного вопроса, котик радуется, повторно голосовать нельзя", async ({ page, request }) => {
    const author = await apiRegister(request, "va");
    const poll = await apiPoll(request, author);
    await page.goto(`/p/${poll.slug}`);
    await expect(page.getByRole("button", { name: "Отправить" })).toBeDisabled();
    await page.getByRole("button", { name: "Go" }).click();
    await page.getByRole("button", { name: "Отправить" }).click();
    await expect(page.getByTestId("cat-say")).toContainText("Голос принят");
    await expect(page.getByTestId("total-responses")).toHaveText("1");
    await expect(page.getByRole("img", { name: "Go: 100%, голосов 1" })).toBeVisible();
    // Cookie гостя: после перезагрузки опрос помнит голос, кнопки «Пройти» нет.
    await page.reload();
    await expect(page.getByTestId("total-responses")).toHaveText("1");
    await expect(page.getByText(/автор не разрешил перепрохождение/)).toBeVisible();
    await expect(page.getByRole("button", { name: /Перепройти/ })).toHaveCount(0);
  });

  test("анкета: обложка, лимит множественного выбора, проверка ответов, итоги по вопросам", async ({ page, request }) => {
    const author = await apiRegister(request, "vs");
    const poll = await apiPoll(request, author, {
      questions: [
        { text: "Какой язык?", type: "single", options: ["Python", "Go"] },
        { text: "Какие темы?", type: "multiple", options: ["Веб", "ИИ", "Игры"], min_choices: 1, max_choices: 2 },
        { text: "Нагрузка?", type: "scale" },
      ],
    });
    await page.goto(`/p/${poll.slug}`);
    await expect(page.getByTestId("answer-cover")).toBeVisible();
    await page.getByRole("button", { name: /Начать опрос/ }).click();
    await page.getByRole("button", { name: "Python" }).click();
    await page.getByRole("button", { name: /Далее/ }).click();
    await page.getByRole("button", { name: "Веб" }).click();
    await page.getByRole("button", { name: "ИИ" }).click();
    await expect(page.getByRole("button", { name: "Игры" })).toBeDisabled();
    await page.getByRole("button", { name: /Далее/ }).click();
    await page.getByRole("button", { name: "4", exact: true }).click();
    await page.getByRole("button", { name: "Проверить ответы" }).click();
    const review = page.getByTestId("answer-review");
    await expect(review).toContainText("Веб, ИИ");
    await review.getByRole("button", { name: "Изменить" }).first().click();
    await page.getByRole("button", { name: "Go" }).click();
    await page.getByRole("button", { name: /Далее/ }).click();
    await page.getByRole("button", { name: /Далее/ }).click();
    await page.getByRole("button", { name: "Проверить ответы" }).click();
    await page.getByRole("button", { name: "Отправить ответы" }).click();
    await expect(page.getByTestId("survey-question")).toHaveCount(3);
    await expect(page.getByTestId("scale-avg")).toHaveText("4,0");
    await expect(page.getByRole("img", { name: "Go: 100%, голосов 1" })).toBeVisible();
  });

  test("живые результаты: голос второго участника виден первому без перезагрузки", async ({ browser, request }) => {
    const author = await apiRegister(request, "live");
    const poll = await apiPoll(request, author);
    const first = await (await browser.newContext()).newPage();
    await first.goto(`/p/${poll.slug}`);
    await first.getByRole("button", { name: "Python" }).click();
    await first.getByRole("button", { name: "Отправить" }).click();
    await expect(first.getByTestId("total-responses")).toHaveText("1");
    await expect(first.getByText("обновляется вживую")).toBeVisible();
    const second = await (await browser.newContext()).newPage();
    await second.goto(`/p/${poll.slug}`);
    await second.getByRole("button", { name: "Go" }).click();
    await second.getByRole("button", { name: "Отправить" }).click();
    await expect(first.getByTestId("total-responses")).toHaveText("2");
    await expect(first.getByRole("img", { name: "Go: 50%, голосов 1" })).toBeVisible();
  });

  test("перепрохождение заменяет ответ, число прохождений не растёт", async ({ page, request }) => {
    const author = await apiRegister(request, "rv");
    const user = await apiRegister(request, "rvu");
    const poll = await apiPoll(request, author, { allow_revote: true });
    await apiVote(request, user, poll, 0);
    await useSession(page, user);
    await page.goto(`/p/${poll.slug}`);
    await expect(page.getByRole("img", { name: "Python: 100%, голосов 1" })).toBeVisible();
    await page.getByRole("button", { name: /Перепройти/ }).click();
    await expect(page.getByRole("button", { name: "Python" })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Go" }).click();
    await page.getByRole("button", { name: "Отправить" }).click();
    await expect(page.getByTestId("total-responses")).toHaveText("1");
    await expect(page.getByRole("img", { name: "Go: 100%, голосов 1" })).toBeVisible();
  });

  test("опрос для пользователей: гостю — вход, после входа можно голосовать, автор видит участников", async ({ page, request, browser }) => {
    const author = await apiRegister(request, "reg");
    const user = await apiRegister(request, "regu");
    const poll = await apiPoll(request, author, { access_mode: "registered", title: "Только для своих" });
    await page.goto(`/p/${poll.slug}`);
    await expect(page.getByRole("heading", { name: "Этот опрос только для пользователей" })).toBeVisible();
    await page.getByRole("link", { name: "Войти" }).click();
    await page.getByLabel("Почта").fill(user.email);
    await page.getByLabel("Пароль", { exact: true }).fill("Karasiki-Test-2026!");
    await page.getByRole("button", { name: "Войти" }).click();
    await expect(page).toHaveURL(`/p/${poll.slug}`);
    await page.getByRole("button", { name: "Go" }).click();
    await page.getByRole("button", { name: "Отправить" }).click();
    await expect(page.getByTestId("total-responses")).toHaveText("1");
    const ap = await browser.newPage();
    await useSession(ap, author);
    await ap.goto(`/p/${poll.slug}`);
    await ap.getByRole("button", { name: "Список проголосовавших" }).click();
    await expect(ap.getByTestId("voters")).toContainText(`@${user.nickname}`);
    await expect(ap.getByTestId("voters")).toContainText("Go");
    await ap.close();
  });

  test("в анонимном опросе автор не видит список проголосовавших", async ({ page, request }) => {
    const author = await apiRegister(request, "anon");
    const poll = await apiPoll(request, author);
    await useSession(page, author);
    await page.goto(`/p/${poll.slug}`);
    await expect(page.getByTestId("author-panel")).toBeVisible();
    await expect(page.getByRole("button", { name: "Список проголосовавших" })).toHaveCount(0);
  });
});
