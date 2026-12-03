import { expect, test } from "@playwright/test";

const APP_ROUTES = [
  "/",
  "/sales",
  "/customers",
  "/khata",
  "/payments",
  "/inventory",
  "/purchases",
  "/suppliers",
  "/expenses",
  "/reports",
  "/settings",
];

test.describe("Fazal Sattar & Sons — App, API & Interactive Button Checks", () => {
  test("health API returns valid JSON", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBeLessThan(500);
    const json = await res.json();
    expect(json).toHaveProperty("ok", true);
    expect(json).toHaveProperty("database");
  });

  test("renders login page cleanly without developer jargon", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/login");
    await expect(page.getByText("Fazal Sattar & Sons")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Owner Sign In/i })).toBeVisible();
    await expect(page.locator("body")).not.toContainText("supabase/migrations");
    await expect(page.locator("body")).not.toContainText(".env.local");
    expect(errors).toHaveLength(0);
  });

  test("all 11 module routes render without runtime errors or dev banners", async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    for (const route of APP_ROUTES) {
      const response = await page.goto(route);
      expect(response?.status()).toBeLessThan(500);
      await expect(page.locator("body")).toBeVisible();
      await expect(page.locator("body")).not.toContainText("supabase/migrations");
      await expect(page.locator("body")).not.toContainText(".env.local");
    }

    expect(errors).toHaveLength(0);
  });

  test("all primary creation buttons are clickable and open their dialogs", async ({ page }) => {
    test.setTimeout(120_000);

    await page.goto("/sales");
    if (page.url().includes("/login")) return;
    await page.getByRole("button", { name: /New Sale/i }).click();
    await expect(page.getByRole("heading", { name: /Record New Rice Sale/i })).toBeVisible();

    await page.goto("/customers");
    await page.getByRole("button", { name: /Add Customer/i }).click();
    await expect(page.getByRole("heading", { name: /Add New Customer/i })).toBeVisible();

    await page.goto("/payments");
    await page.getByRole("button", { name: /Record Payment/i }).click();
    await expect(page.getByRole("heading", { name: /Collect Customer Payment/i })).toBeVisible();

    await page.goto("/inventory");
    await page.getByRole("button", { name: /Stock Adjustment/i }).click();
    await expect(page.getByRole("heading", { name: /Record Stock Adjustment/i })).toBeVisible();

    await page.goto("/purchases");
    await page.getByRole("button", { name: /New Purchase/i }).click();
    await expect(page.getByRole("heading", { name: /Record Rice Purchase/i })).toBeVisible();

    await page.goto("/suppliers");
    await page.getByRole("button", { name: /Add Supplier/i }).click();
    await expect(page.getByRole("heading", { name: /Add New Supplier/i })).toBeVisible();

    await page.goto("/expenses");
    await page.getByRole("button", { name: /Add Expense/i }).click();
    await expect(page.getByRole("heading", { name: /Record Business Expense/i })).toBeVisible();
  });

  test("mobile navigation drawer opens and closes cleanly", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    if (page.url().includes("/login")) return;

    const openBtn = page.getByRole("button", { name: /Open navigation menu/i });
    await expect(openBtn).toBeVisible();
    await openBtn.click();
    await expect(page.getByRole("link", { name: "Customer Khata" })).toBeVisible();
    await page.getByRole("button", { name: /Close navigation menu/i }).click();
  });
});
