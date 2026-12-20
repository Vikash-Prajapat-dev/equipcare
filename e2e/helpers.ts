import { expect, type Page } from "@playwright/test";

export const PASSWORD = "E2e-only-password";

export const users = {
  admin: { phone: "9000000001", state: "e2e/.auth/admin.json" },
  engineer: { phone: "9000000002", state: "e2e/.auth/engineer.json" },
  hod: { phone: "9000000003", state: "e2e/.auth/hod.json" },
} as const;

export async function logIn(page: Page, phone: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

/** True when the page scrolls sideways, which should never happen on a phone. */
export async function overflows(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
}

/** A 1x1 PNG, enough for the server to accept as a photo. */
export const tinyPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWmMIQAAAABJRU5ErkJggg==",
  "base64",
);
