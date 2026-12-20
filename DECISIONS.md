# Decisions

Choices made where `Spec.md` was silent or unclear.

## Phase 1

### Data model additions to section 4

| Addition | Reason |
| --- | --- |
| `ticket_event` table | The data model keeps only the latest ticket status, but history must be append-only. Every status move is one row. |
| `schedule.interval_value` + `interval_unit` (replaces `interval_days`) | Section 3 asks for intervals in days **or months**. Three months is not 90 days. |
| `schedule.active` | A schedule is switched off, never deleted. |
| `asset.risk_class` | Listed in the section 3 asset register but missing from the section 4 table. |
| `ticket.photo_url` | Section 3 says a ticket has a photo. |
| `user.created_at` | Ordinary record keeping. |
| `_paise` columns are 64-bit | A 32-bit integer stops at about Rs 2.1 crore, less than some imaging equipment costs. |

### History is protected by the database

Triggers in the first migration refuse `DELETE` and `TRUNCATE` on assets,
schedules, tickets, ticket events, work orders, parts, status periods and the
audit log. Ticket events, work orders, parts and audit entries also refuse
`UPDATE`. A status period can only be closed once. Phase 6's nightly demo reset
must therefore drop and rebuild the database (`prisma migrate reset`).

### Maintenance rules

- Dates such as "next due" are calendar dates in Indian time (Asia/Kolkata).
- Work due today is not overdue until the next day.
- Adding months to a day that does not exist clamps to the month's end
  (31 January + 1 month = 28 or 29 February).
- "Per asset or category": each schedule belongs to one asset. The category holds
  the default intervals used to create schedules.

### Tools

- Prisma 6 (stable, simple setup) rather than Prisma 7.
- `bcryptjs`: the bcrypt algorithm with no native build step.
- Fonts are bundled from npm, so no internet is needed on the hospital LAN.
- Language is stored in a cookie, not the URL, so QR links stay `/a/<tag>`.
- Auth.js arrives in Phase 2 and Playwright in Phase 7, when first used.
- `uptime.ts` is written test-first in Phase 3, as that phase's prompt asks.
- The `backup` compose service arrives with backups in Phase 5.

- `package.json` overrides pin patched versions of `postcss`, `effect` and
  `deepmerge-ts`, which Next 15 and Prisma 6 would otherwise pull in with known
  vulnerabilities. Drop them once those packages update.
- The Docker image uses npm 10. If `npm ci` fails there after changing
  dependencies on npm 11, run `npx npm@10 install --package-lock-only`.

### Seed

- Runs only on an empty database.
- No default password. It uses `SEED_PASSWORD`, or generates one and prints it once.

### Public endpoints

`GET /api/health` needs no login because Docker calls it. It returns no data.

## Phase 3

### Who may do what with tickets

Section 7 lists tickets for the engineer and, read only, the department head.
Admins can also read and move tickets, so a hospital is never stuck when its one
engineer is away.

### Tickets and downtime

- Moves: open → assigned, in progress or resolved; assigned → in progress,
  waiting for parts or resolved; in progress ↔ waiting for parts, and either →
  resolved; resolved → closed, or back to in progress; closed is final.
- A public report never marks equipment as down, so nobody without a login can
  create downtime. The engineer says whether the device can be used.
- When the engineer marks it unusable, downtime counts from the time the fault
  was reported, not from when work began. A reopened ticket counts from the
  reopening.
- A ticket resolved without ever being marked asks "was the device unusable
  while this fault was open?", so a quick fix still shows its outage.
- Equipment stays down while any unfixed ticket holds it down.
- `ticket.down_status` (added) records that hold.

### Equipment register

- The tag never changes, because it is printed on the device.
- Engineers and admins edit; only an admin can decommission or bring back.
  Equipment with unfixed faults cannot be decommissioned.
- The department follows the chosen location.
- CSV export arrives with the other exports in Phase 5.

### Public fault report

- Anyone who can open `/a/<tag>` sees the name and location only.
- 5 reports an hour from one address **for each device**
  (`FAULT_REPORTS_PER_HOUR`). Section 7 says 5 per address, but Docker Desktop
  can hide the caller's address, which would give the whole hospital 5 between
  them. Agreed with the owner.
- 100 an hour from everywhere together (`FAULT_REPORTS_PER_HOUR_TOTAL`), because
  an address can be forged and a ticket can never be deleted.
- Photos: JPEG, PNG or WebP up to 8 MB, checked by content, and visible only
  after login. They are stored as taken, including any location data a phone
  puts inside them.

## Phase 6

### Front page

- `/` is the landing page for everyone, including a hospital's own server. The
  temporary health card is gone; `/api/health` remains.
- "Try the live demo" appears only in demo mode or when `DEMO_URL` is set.
- The GitHub address comes from `REPO_URL` and is a placeholder until set. The
  contact is a placeholder, with no email address.
- The admin guide link points at `ADMIN_GUIDE.md`, written in Phase 7.

### Demo mode

- Anyone can use the demo logins, so it refuses file uploads and any change to
  users or passwords. Other changes last until the nightly reset.
- The reset drops and rebuilds the database, from GitHub Actions. It refuses
  unless `DEMO_MODE=true` and the data is marked as demo data by the seed.

### Phones

- Scanning works three ways: live camera (HTTPS or localhost only), a photo of
  the label, or typing the number. Only the tag is taken from a QR code, so a
  foreign code cannot send the phone elsewhere.
- The installed app caches only a "no connection" page: no records are kept on a
  shared phone, and nothing can be recorded offline.

## Phase 5

### Reports

- Periods: this month, 30, 90 or 365 days. The dashboard shows this month.
- A department's uptime is all its in-service time over all its tracked time.
- Mean time to repair is from report to "resolved", for faults resolved in the
  period.
- Repeat failures count tickets opened in the last 90 days, including public
  reports that turned out to be nothing.
- "Due for replacement" means 10 years since purchase, or repair work orders
  reaching half the purchase price. Equipment missing that data is not judged.
- Department heads see all reports, including costs, for their department only.

### Audit pack, exports and log

- The "PDF" is the browser's Print > Save as PDF; no PDF library.
- The audit pack names the reporter of a fault but leaves out their phone.
- The asset CSV uses the import columns. It cannot be re-imported over existing
  equipment, because import only adds.
- Text starting with `=`, `+`, `-` or `@` gets a leading `'` in CSV files, so a
  spreadsheet does not run it.
- An admin can download one staff member's data (section 8). Exports are logged.

### Backups

- One encrypted file (GnuPG, AES-256) holds the database dump and uploads.
- No unencrypted backups: without a passphrase of 12 characters, none are taken,
  the service shows unhealthy and the admin's dashboard says so.
- Old files are removed only after a new backup has been written and read back.
- A restore loads into a new database and renames the old one, never drops it.
- Section 5's nightly job is only the backup; overdue and expiry lists are live.
- The `secrets` volume is not backed up. A lost `AUTH_SECRET` only signs people
  out.

## Phase 4

### Schedules

- "Per asset or category": a schedule belongs to one asset. "Schedule a
  category" adds it to every item in the category that lacks one of that type.
  Equipment added or imported later does not get one automatically.
- One active schedule per asset per type. A schedule is stopped, never deleted.
- Overdue and expiry lists are worked out when a page is opened, so they are
  never stale. Section 5's nightly job is not needed for them.

### Work orders

- A work order can never be edited or deleted. Sign-off is the logged-in user
  plus a confirm box.
- Maintenance and calibration are recorded against a schedule. A repair stands
  alone or is linked to a ticket, and does not change the ticket's status.
- Work entered late that is older than the last recorded work does not move the
  next due date.
- A part's cost is for the whole line. The work order cost is service plus parts.
- Admins can record work too, as with tickets.

### Warranty and AMC

- Alerts appear in the app only; no email or SMS.
- A later AMC silences the warranty alert. Ended cover stays listed for 90 days.

## Phase 2

### Logins

- Sessions last 12 hours. Role and status are read from the database on every
  request, so deactivation and role changes apply at once. A password change or
  reset signs out every device.
- Five wrong tries for a phone from one address block it for 15 minutes (30 from
  all addresses). The counter is in memory and resets when the app restarts.
- **Cookies and HTTPS:** section 8 asks for secure cookies, but a hospital LAN
  usually serves plain `http://`, where a browser would drop them. Cookies are
  always `httpOnly`, and `Secure` only when the site is served over HTTPS. On
  plain HTTP, others on the same network could read passwords in transit.
- A real installation creates its first admin with `npm run create-admin`, not
  through a public sign-up page.
- `AUTH_SECRET` is generated on first start when `.env` leaves it empty.

### Setup records and users

- Nothing is deleted. Departments, locations, vendors and categories are
  archived; users are deactivated.
- Deleting staff data on request (section 8) erases the user's name and phone
  and closes the login. Audit entries hold ids only, so they need no erasing.
- Downloading one person's data (section 8) comes with the Phase 5 exports.

### CSV import

- All or nothing: one bad row imports none. The file is checked first.
- Import only adds. It refuses a tag, or a make + model + serial, that already
  exists, because assets cannot be deleted afterwards.
- Unknown departments, locations, categories and vendors are errors unless the
  admin ticks "create".
- Only name, category, department and location are required. Make, model and
  serial may be empty, as real spreadsheets often lack them.
- Dates are `DD-MM-YYYY` or `YYYY-MM-DD`. Costs are in rupees.
- Limits: 2 MB and 5000 rows.
- Maintenance schedules are not created on import; they arrive in Phase 4.
- Front-page speed (measured 19 December 2026 with Lighthouse 12 against the
  Docker build on the development PC, whose processor was at 100%):
  accessibility, best practices and SEO 100; performance 89 and 98 with the
  desktop profile; 96 (three runs) with the mobile profile and the processor
  slowdown set to 2 for a slow host; 61 to 82 with the default mobile slowdown
  of 4. Measure again on the deployed demo.
- Page titles and descriptions go in `<head>` for every visitor, and the
  stylesheet is inlined (`next.config.ts`).

## Phase 7

- End-to-end tests run only against a throwaway copy (`e2e/compose.yml`, port
  3917, database in memory). The address is fixed so they cannot be pointed at a
  real installation, whose records could not be deleted afterwards.
- They run on a phone-sized screen (Pixel 7) in Chromium only. iPhone Safari is
  on the hand checklist.
- The fault-report and record-work forms stay disabled until the page's scripts
  have loaded, so the browser cannot send them itself and lose what was typed.
- "Fault report in under 20 seconds on a mid-range phone" cannot be tested
  automatically. It is on the hand checklist.
