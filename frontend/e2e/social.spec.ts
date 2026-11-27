import { expect, test } from "@playwright/test";
import { apiLogin, apiPoll, apiRegister, DEMO, DEMO_PASSWORD, useSession } from "./helpers";

test.describe("Комментарии, жалобы и модерация", () => {
  test("комментарий, ответ, лайк; свой комментарий лайкнуть нельзя; автор опроса удаляет", async ({ page, request, browser }) => {
    const author = await apiRegister(request, "ca");
    const alice = await apiRegister(request, "alice");
    const bob = await apiRegister(request, "bob");
    const poll = await apiPoll(request, author);
    await useSession(page, alice);
    await page.goto(`/p/${poll.slug}`);
    await page.getByRole("button", { name: "Go" }).click();
    await page.getByRole("button", { name: "Отправить" }).click();
    await page.getByLabel("Написать комментарий").fill("Голосую за Go!");
    await page.getByRole("button", { name: "Опубликовать" }).click();
    const mine = page.getByTestId("comment").filter({ hasText: "Голосую за Go!" });
    await expect(mine).toBeVisible();
    await expect(mine.getByRole("button", { name: /Нравится/ })).toBeDisabled();

    const bp = await browser.newPage();
    await useSession(bp, bob);
    await bp.goto(`/p/${poll.slug}`);
    const c = bp.getByTestId("comment").filter({ hasText: "Голосую за Go!" });
    await c.getByRole("button", { name: /Нравится, 0/ }).click();
    await expect(c.getByRole("button", { name: /Нравится, 1/ })).toBeVisible();
    await c.getByRole("button", { name: "Ответить" }).click();
    await bp.getByLabel(`Ответ для @${alice.nickname}`).fill("А я за Python");
    await bp.getByRole("button", { name: "Опубликовать" }).last().click();
    await expect(bp.getByText("А я за Python")).toBeVisible();
    await expect(bp.getByRole("heading", { name: /Комментарии · 2/ })).toBeVisible();
    await bp.close();

    const ap = await browser.newPage();
    await useSession(ap, author);
    await ap.goto(`/p/${poll.slug}`);
    ap.once("dialog", (d) => d.accept());
    await ap.getByTestId("comment").filter({ hasText: "Голосую за Go!" }).getByRole("button", { name: "Удалить" }).first().click();
    await expect(ap.getByRole("heading", { name: /Комментарии · 0/ })).toBeVisible();
    await ap.close();
  });

  test("жалоба → модератор удаляет с предупреждением → автор видит предупреждение", async ({ page, request, browser }) => {
    const author = await apiRegister(request, "ma");
    const rude = await apiRegister(request, "rude");
    const poll = await apiPoll(request, author);
    const text = `Грубость ${Date.now()}`;
    await request.post(`/api/polls/${poll.slug}/comments`, { headers: { Authorization: `Bearer ${rude.access}` }, data: { text } });

    await useSession(page, author);
    await page.goto(`/p/${poll.slug}`);
    await page.getByTestId("comment").filter({ hasText: text }).getByRole("button", { name: "Пожаловаться" }).click();
    await page.getByRole("dialog").getByLabel("Причина").fill("Оскорбление");
    await page.getByRole("button", { name: "Отправить жалобу" }).click();
    await expect(page.getByText("Жалоба отправлена модераторам")).toBeVisible();

    const mod = await apiLogin(request, DEMO.moderator, DEMO_PASSWORD);
    const mp = await browser.newPage();
    await useSession(mp, mod);
    await mp.goto("/me");
    await mp.getByRole("link", { name: "Модерация" }).click();
    const report = mp.getByTestId("report").filter({ hasText: text });
    await expect(report).toContainText("Оскорбление");
    await expect(report).toContainText(`@${rude.nickname}`);
    await report.getByRole("button", { name: "Удалить" }).click();
    await mp.getByRole("dialog").getByLabel("Текст предупреждения").fill("Без оскорблений");
    await mp.getByRole("dialog").getByRole("button", { name: "Удалить" }).click();
    await expect(mp.getByText("Удалено, автор получил предупреждение")).toBeVisible();
    await mp.close();

    const rp = await browser.newPage();
    await useSession(rp, rude);
    await rp.goto("/me?tab=warnings");
    await expect(rp.getByText("Без оскорблений")).toBeVisible();
    await rp.close();
  });

  test("обычному пользователю разделы модерации недоступны", async ({ page, request }) => {
    await useSession(page, await apiRegister(request, "plain"));
    await page.goto("/moderation");
    await expect(page.getByText("Раздел доступен только модераторам и администраторам.")).toBeVisible();
    await page.goto("/me");
    await expect(page.getByRole("link", { name: "Модерация" })).toHaveCount(0);
  });

  test("администратор блокирует и разблокирует пользователя, назначает модератора", async ({ page, request }) => {
    const target = await apiRegister(request, "ban");
    const admin = await apiLogin(request, DEMO.admin, DEMO_PASSWORD);
    await useSession(page, admin);
    await page.goto("/admin/users");
    await page.getByLabel("Поиск пользователей").fill(target.nickname);
    await page.getByRole("button", { name: "Найти" }).click();
    const row = page.getByTestId(`user-${target.nickname}`);
    await row.getByRole("button", { name: "Сделать модератором" }).click();
    await expect(row).toContainText("Модератор");
    page.once("dialog", (d) => d.accept("Спам"));
    await row.getByRole("button", { name: "Заблокировать" }).click();
    await expect(row).toContainText("заблокирован");
    const denied = await request.post("/api/auth/login", { data: { email: target.email, password: "Karasiki-Test-2026!" } });
    expect(denied.status()).toBe(401);
    await row.getByRole("button", { name: "Разблокировать" }).click();
    await expect(row).toContainText("активен");
    const ok = await request.post("/api/auth/login", { data: { email: target.email, password: "Karasiki-Test-2026!" } });
    expect(ok.status()).toBe(200);
  });

  test("три предупреждения блокируют автоматически", async ({ page, request }) => {
    const target = await apiRegister(request, "auto");
    const admin = await apiLogin(request, DEMO.admin, DEMO_PASSWORD);
    await useSession(page, admin);
    await page.goto("/admin/users");
    await page.getByLabel("Поиск пользователей").fill(target.nickname);
    await page.getByRole("button", { name: "Найти" }).click();
    await page.getByTestId(`user-${target.nickname}`).getByRole("button", { name: "История" }).click();
    const dialog = page.getByRole("dialog");
    for (let i = 1; i <= 3; i++) {
      await dialog.getByLabel("Причина предупреждения").fill(`Нарушение ${i}`);
      await dialog.getByRole("button", { name: "Выдать" }).click();
      await expect(dialog.getByText(`Нарушение ${i}`)).toBeVisible();
    }
    await expect(dialog.getByText(/заблокирован автоматически/)).toBeVisible();
    await expect(dialog.getByText(/автоматически · .*действует/)).toBeVisible();
  });
});
