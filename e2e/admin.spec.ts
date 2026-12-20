/** What the admin does: import the register, read reports, export. */
import { expect, test } from "@playwright/test";
import { overflows, users } from "./helpers";

test.use({ storageState: users.admin.state });

const csv = (rows: string[]) => ({
  name: "register.csv",
  mimeType: "text/csv",
  buffer: Buffer.from(`name,category,department,location,serial\r\n${rows.join("\r\n")}\r\n`),
});

test("a CSV with a mistake imports nothing, and a correct one imports all", async ({ page }) => {
  await page.goto("/import");
  const file = page.getByLabel("CSV file");

  await file.setInputFiles(csv(["Good Pump,Infusion Pump,ICU,ICU Bay A,E2E-1", "Bad Pump,Infusion Pump,Nowhere,Room,E2E-2"]));
  await page.getByRole("button", { name: "Check file" }).click();
  await expect(page.getByText("Nothing was imported.")).toBeVisible();

  await file.setInputFiles(csv(["Imported Pump A,Infusion Pump,ICU,ICU Bay A,E2E-3", "Imported Pump B,Infusion Pump,ICU,ICU Bay B,E2E-4"]));
  await page.getByRole("button", { name: "Check file" }).click();
  await page.getByRole("button", { name: "Import 2 items" }).click();
  await expect(page.getByText("2 items were imported.")).toBeVisible();

  const exported = await (await page.request.get("/api/export/assets.csv")).text();
  expect(exported).toContain("Imported Pump A");
  expect(exported).not.toContain("Good Pump");
});

test("every main screen opens and fits a phone", async ({ page }) => {
  const screens = [
    "/dashboard",
    "/assets",
    "/tickets",
    "/maintenance",
    "/maintenance/expiry",
    "/reports",
    "/import",
    "/audit",
    "/setup/departments",
    "/setup/categories",
    "/setup/vendors",
    "/setup/users",
    "/account",
    "/scan",
  ];
  for (const path of screens) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await expect(page.getByRole("heading", { level: 1 }), path).toBeVisible();
    expect(await overflows(page), `${path} scrolls sideways`).toBe(false);
  }
});

test("the audit pack and labels can be printed", async ({ page }) => {
  await page.goto("/reports");
  await page.getByRole("link", { name: "ICU", exact: true }).click();
  await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeVisible();
  await expect(page.locator("body")).toContainText("Ventilator 1");

  await page.goto("/labels?tag=EQ-000001&format=small");
  await expect(page.getByText("Scan to report a fault")).toBeVisible();
});
