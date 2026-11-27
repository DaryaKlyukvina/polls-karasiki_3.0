import { expect, test } from "@playwright/test";
import { apiRegister, PASSWORD, uiLogin, uniq } from "./helpers";

test.describe("Учётная запись", () => {
  test("регистрация через форму открывает профиль", async ({ page }) => {
    const nick = uniq("reg");
    await page.goto("/register");
    await page.getByLabel("Почта").fill(`${nick}@e2e.test`);
    await page.getByLabel("Никнейм").fill(nick);
    await page.getByLabel("Пароль", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Повторите пароль").fill(PASSWORD);
    const submit = page.getByRole("button", { name: "Зарегистрироваться" });
    await expect(submit).toBeDisabled(); // без согласия с условиями
    await page.getByLabel(/Принимаю условия/).check();
    await submit.click();
    await expect(page).toHaveURL("/");
    await page.goto("/me");
    await expect(page.getByTestId("profile-nickname")).toHaveText(`@${nick}`);
  });

  test("занятый никнейм и несовпадающие пароли показывают ошибки", async ({ page, request }) => {
    const taken = await apiRegister(request, "dup");
    await page.goto("/register");
    await page.getByLabel("Почта").fill(`${uniq("x")}@e2e.test`);
    await page.getByLabel("Никнейм").fill(taken.nickname.toUpperCase());
    await page.getByLabel("Пароль", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Повторите пароль").fill(PASSWORD + "1");
    await page.getByLabel(/Принимаю условия/).check();
    await page.getByRole("button", { name: "Зарегистрироваться" }).click();
    await expect(page.getByText("Пароли не совпадают.")).toBeVisible();
    await page.getByLabel("Повторите пароль").fill(PASSWORD);
    await page.getByRole("button", { name: "Зарегистрироваться" }).click();
    await expect(page.getByRole("alert")).toContainText("уже заняты");
  });

  test("неверный пароль не пускает, верный — пускает, выход работает", async ({ page, request }) => {
    const u = await apiRegister(request, "log");
    await page.goto("/login");
    await page.getByLabel("Почта").fill(u.email);
    await page.getByLabel("Пароль", { exact: true }).fill("wrong-password");
    await page.getByRole("button", { name: "Войти" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await uiLogin(page, u.email);
    await page.goto("/me?tab=settings");
    await page.getByTestId("logout").click();
    await page.goto("/me");
    await expect(page).toHaveURL(/\/login/);
  });

  test("закрытые разделы отправляют на вход и возвращают обратно", async ({ page, request }) => {
    const u = await apiRegister(request, "back");
    await page.goto("/create");
    await expect(page).toHaveURL(/\/login/);
    await page.getByLabel("Почта").fill(u.email);
    await page.getByLabel("Пароль", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Войти" }).click();
    await expect(page).toHaveURL(/\/create$/);
    await expect(page.getByRole("heading", { name: "Новый опрос" })).toBeVisible();
  });
});
