/** Screens work in Hindi and English (SPEC.md section 10). */
import { expect, test } from "@playwright/test";
import { overflows, users } from "./helpers";

test("the front page switches to Hindi", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Every device working.");
  await page.getByRole("button", { name: "हिन्दी" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("हर उपकरण चालू");
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  expect(await overflows(page)).toBe(false);
});

test.describe("staff screens", () => {
  test.use({ storageState: users.engineer.state });

  test("stay in Hindi from screen to screen", async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: "locale", value: "hi", url: baseURL! }]);
    for (const path of ["/dashboard", "/assets", "/tickets", "/maintenance", "/reports", "/a/EQ-000001/report"]) {
      await page.goto(path);
      await expect(page.locator("html"), path).toHaveAttribute("lang", "hi");
      // Some Devanagari must be on the page.
      await expect(page.locator("body"), path).toContainText(/[\u0900-\u097F]{3,}/);
      expect(await overflows(page), `${path} scrolls sideways`).toBe(false);
    }
  });
});
