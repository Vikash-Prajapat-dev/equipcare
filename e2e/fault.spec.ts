/**
 * SPEC.md section 10: scan the QR, report a fault with a photo, the engineer
 * resolves it, and uptime shows the outage.
 */
import { expect, test } from "@playwright/test";
import QRCode from "qrcode";
import { tinyPng, users } from "./helpers";

// Ventilator 2 has no seeded fault.
const TAG = "EQ-000002";

test("a scanned fault is reported, worked and counted as downtime", async ({ page, browser, baseURL }) => {
  const staffContext = await browser.newContext({ storageState: users.engineer.state });
  const engineer = await staffContext.newPage();

  await engineer.goto(`/a/${TAG}`);
  await expect(engineer).toHaveURL(/\/assets\//);
  const assetUrl = engineer.url();
  await expect(engineer.getByText("No downtime")).toBeVisible();

  // A nurse, not logged in, scans the label.
  const label = await QRCode.toBuffer(`${baseURL}/a/${TAG}`, { width: 600 });
  await page.goto("/scan");
  await page.locator('input[type="file"]').setInputFiles({ name: "label.png", mimeType: "image/png", buffer: label });
  await expect(page).toHaveURL(new RegExp(`/a/${TAG}$`));
  await page.getByRole("link", { name: "Report a fault" }).click();
  await page.getByRole("button", { name: "Does not power on" }).click();
  await page.locator('input[name="photo"]').setInputFiles({ name: "fault.png", mimeType: "image/png", buffer: tinyPng });
  await page.getByRole("button", { name: "Send report" }).click();
  const answer = await page.getByRole("status").textContent();
  const number = /Ticket #(\d+)/.exec(answer ?? "")?.[1];
  expect(number).toBeTruthy();

  // The engineer works the ticket.
  await engineer.goto("/tickets");
  await engineer.getByRole("link", { name: new RegExp(`#${number}\\b`) }).click();
  await expect(engineer.getByRole("heading", { name: `#${number} · Open` })).toBeVisible();
  await expect(engineer.getByRole("img", { name: "Photo" })).toBeVisible();

  const status = engineer.locator('select[name="to"]');
  const save = engineer.getByRole("button", { name: "Save" });

  await status.selectOption("ASSIGNED");
  await engineer.locator('select[name="assigneeId"]').selectOption({ label: "Demo Engineer" });
  await save.click();
  await expect(engineer.getByRole("heading", { name: `#${number} · Assigned` })).toBeVisible();

  await status.selectOption("IN_PROGRESS");
  await engineer.locator('select[name="condition"]').selectOption("UNDER_REPAIR");
  await save.click();
  await expect(engineer.getByRole("heading", { name: `#${number} · In progress` })).toBeVisible();
  await expect(engineer.getByText("The equipment is out of use because of this fault.")).toBeVisible();

  await status.selectOption("RESOLVED");
  await engineer.locator('input[name="note"]').fill("Fuse replaced and tested");
  await save.click();
  await expect(engineer.getByRole("heading", { name: `#${number} · Resolved` })).toBeVisible();

  await engineer.goto(assetUrl);
  await expect(engineer.getByText("In service", { exact: true })).toBeVisible();
  await expect(engineer.getByText("Out of use for less than an hour")).toBeVisible();

  await staffContext.close();
});

test("the public report route stops after five reports for one device", async ({ request, baseURL }) => {
  const report = () =>
    request.post("/api/public/assets/EQ-000003/faults", {
      headers: { origin: baseURL! },
      data: { problem: "Alarm keeps sounding", urgency: "LOW" },
    });

  for (let attempt = 1; attempt <= 5; attempt++) expect((await report()).status()).toBe(201);
  expect((await report()).status()).toBe(429);
});
