/** Who can see and change what, checked against the running server. */
import { expect, test } from "@playwright/test";
import { users } from "./helpers";

test.describe("without a login", () => {
  test("private pages and APIs are refused", async ({ page, request }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
    for (const path of ["/api/assets", "/api/tickets", "/api/export/assets.csv", "/api/reports/cost"]) {
      expect((await request.get(path)).status(), path).toBe(401);
    }
  });

  test("a scanned label shows the name and place, but no history or cost", async ({ page }) => {
    await page.goto("/a/EQ-000001");
    await expect(page.getByRole("heading", { name: "Ventilator 1" })).toBeVisible();
    await expect(page.getByText("ICU · ICU Bay A")).toBeVisible();
    await expect(page.locator("body")).not.toContainText("₹");
    await expect(page.locator("body")).not.toContainText("Work done");
  });
});

test.describe("as the ICU head", () => {
  test.use({ storageState: users.hod.state });

  test("sees only the ICU and cannot change anything", async ({ page }) => {
    const answer = await page.request.get("/api/assets");
    expect(answer.status()).toBe(200);
    const body = await answer.text();
    expect(body).toContain("Ventilator 1");
    expect(body).not.toContain("X-ray Machine");

    await page.goto("/a/EQ-000001");
    await expect(page).toHaveURL(/\/assets\//);
    await expect(page.getByRole("link", { name: "Record work" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Edit equipment" })).toHaveCount(0);

    // Another department's device shows only the public view.
    await page.goto("/a/EQ-000055");
    await expect(page).toHaveURL(/\/a\/EQ-000055$/);

    expect((await page.request.get("/api/export/assets.csv")).status()).toBe(403);
    await page.goto("/setup/users");
    await expect(page.getByRole("heading", { name: "Users" })).toHaveCount(0);
  });
});
