/** SPEC.md section 10: complete a PM and see the next due date move. */
import { expect, test } from "@playwright/test";
import { formatDate } from "../src/lib/format";
import { addDays, toCalendarDate } from "../src/lib/schedule";
import { users } from "./helpers";

test.use({ storageState: users.engineer.state });

test("completing overdue maintenance moves the next due date", async ({ page }) => {
  // Ventilator 8 is seeded with overdue preventive maintenance, every 90 days.
  await page.goto("/a/EQ-000008");
  const schedule = page.getByRole("listitem").filter({ hasText: "Preventive maintenance" }).filter({
    hasText: "Every 90 days",
  });
  await expect(schedule).toContainText("Overdue");

  await schedule.getByRole("link", { name: "Record work" }).click();
  // Wait for the work form itself: .all() does not wait for anything.
  await expect(page.getByRole("heading", { name: "Record: Preventive maintenance" })).toBeVisible();
  const steps = page.getByRole("radio", { name: "OK", exact: true });
  await expect(steps).toHaveCount(3);
  for (const ok of await steps.all()) await ok.check();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page).toHaveURL(/\/assets\/[^/]+$/);
  const expected = formatDate(addDays(toCalendarDate(new Date()), 90), "en");
  await expect(schedule).toContainText(`Next due ${expected}`);
  await expect(schedule).not.toContainText("Overdue");
});
