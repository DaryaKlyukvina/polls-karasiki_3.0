import { expect, test } from "@playwright/test";
import { apiPoll, apiRegister } from "./helpers";

test.describe("Тема и вёрстка", () => {
  test("тёмная тема включается и сохраняется после перезагрузки", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByTestId("theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe("rgb(23, 24, 29)");
  });

  test("страницы без горизонтальной прокрутки, кнопки не меньше 44 px", async ({ page, request }) => {
    const author = await apiRegister(request, "resp");
    const poll = await apiPoll(request, author);
    for (const path of ["/", "/polls", `/p/${poll.slug}`, "/login"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, path).toBeLessThanOrEqual(1);
    }
    await page.goto(`/p/${poll.slug}`);
    for (const name of ["Python", "Go", "Отправить"]) {
      const box = await page.getByRole("button", { name }).boundingBox();
      expect(box!.height, name).toBeGreaterThanOrEqual(44);
    }
  });
});
