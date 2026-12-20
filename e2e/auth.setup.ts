/** Logs in once per role; the other tests reuse the saved cookies. */
import { test as setup } from "@playwright/test";
import { logIn, users } from "./helpers";

for (const [role, user] of Object.entries(users)) {
  setup(`log in as ${role}`, async ({ page }) => {
    await logIn(page, user.phone);
    await page.context().storageState({ path: user.state });
  });
}
