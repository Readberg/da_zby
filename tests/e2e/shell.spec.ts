import { expect, openMenu, test } from "./helpers/fixtures";

test("header and footer are present and fit the screen", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await openMenu(page);
  await expect(page.getByRole("link", { name: "Главная" })).toHaveAttribute("aria-current", "page");

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("unknown pages show the 404 page with a link home", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  // The 404 shell is drawn by the browser (inline scripts do not run there): the cover must still lift soon.
  await expect(page.locator("html")).toHaveAttribute("data-ready", "", { timeout: 3000 });
  await expect(page.getByRole("heading", { name: "Страница не найдена" })).toBeVisible();
  await page.getByRole("link", { name: "На главную", exact: true }).click();
  await expect(page).toHaveURL("/");
});

test.describe("mobile bottom navigation on a phone", () => {
  test.skip(({ isMobile }) => !isMobile, "the mobile bottom nav exists below 1024 px");

  test("main sections are directly reachable in the compact bottom bar and login stays in header", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("banner").getByRole("link", { name: "Войти" })).toBeVisible();

    const nav = page.getByRole("navigation", { name: "Основная навигация" });
    for (const name of ["Главная", "Прогнозы", "Менеджер", "Чат"]) {
      await expect(nav.getByRole("link", { name })).toBeVisible();
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);

    await nav.getByRole("link", { name: "Прогнозы" }).click();
    await expect(page).toHaveURL(/\/predictions$/);
    await expect(nav.getByRole("link", { name: "Прогнозы" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
