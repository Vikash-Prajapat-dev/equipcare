# EquipCare: Medical Equipment Maintenance Tracker Spec

Dec 13, 2026 · @Vikash

EquipCare is a free, open-source tracker for hospital equipment: an asset register with QR labels, breakdown tickets, preventive maintenance and calibration schedules, and downtime reports, so devices stay working and audits are easy.

## Build it in VS Code with Claude Code

Save this doc as `SPEC.md` in an empty folder, open the folder in VS Code, and paste the master prompt into Claude Code. Then paste the phase prompts one at a time.

### One-time setup (about 20 minutes)

1. Install **Node.js 20 LTS** or newer, **Git**, and **Docker Desktop** (on Windows, turn on WSL 2 when Docker asks).
2. Create an empty folder called `equipcare` and open it in VS Code.
3. Open the Export menu under this doc's title, choose Markdown, move the file into the folder and rename it `SPEC.md`.
4. Open Claude Code in VS Code (Claude icon in the sidebar, or Ctrl+Esc / Cmd+Esc).
5. Paste the **master prompt** and approve file edits and commands after reading them.
6. After each phase run `docker compose up -d`, open http://localhost:3007 and click around before the next phase.
7. Create an empty GitHub repo `equipcare` and ask Claude Code to push to it. You need this for Vercel.

### Master prompt (paste first)

```
You are building EquipCare, a free open-source medical equipment asset and
maintenance tracker for Indian hospitals. The complete spec is in SPEC.md in
this folder. Read all of SPEC.md before writing code.

Rules for the whole project:
- Use exactly the tech stack in SPEC.md (Next.js 15 App Router + TypeScript,
  Tailwind + shadcn/ui, Prisma + PostgreSQL 16, Auth.js credentials,
  next-intl en/hi, Zod, Vitest, Playwright, Docker Compose). No paid services.
- The app runs on port 3007.
- Ticket and maintenance history is append-only. Nothing is deleted;
  decommissioned equipment is marked, not removed.
- Scheduling maths (next due dates, overdue, uptime %) are pure functions in
  src/lib/schedule.ts and src/lib/uptime.ts with thorough unit tests.
- Work in the phases in SPEC.md "Build phases". Do only Phase 1 now, then
  stop and tell me how to run and check it.
- Commit to git after each phase.
- Every API route checks the user's role on the server.
- Keep DECISIONS.md for unclear points; ask me only if a choice changes what
  the product does.

Start Phase 1 now.
```

### Phase prompts (one at a time)

```
Phase 2: Do Phase 2 from SPEC.md (auth, roles, departments, locations,
vendors, equipment categories, CSV import of the asset register).
```

```
Phase 3: Do Phase 3 from SPEC.md (asset register, QR labels, asset page,
breakdown tickets with status flow). Write the Vitest tests for the ticket
status moves and downtime maths first, then make them pass.
```

```
Phase 4: Do Phase 4 from SPEC.md (preventive maintenance and calibration
schedules, due and overdue lists, work orders, checklists, spare parts log,
warranty and AMC tracking with expiry alerts).
```

```
Phase 5: Do Phase 5 from SPEC.md (uptime and downtime reports, cost reports,
repeat-failure list, audit-ready PDF/print pack, CSV, audit log, backups).
```

```
Phase 6: Do Phase 6 from SPEC.md (landing page at /, demo mode for Vercel,
Hindi translations, PWA with phone camera QR scan).
```

```
Phase 7: Do Phase 7 from SPEC.md (Playwright tests, GitHub Actions CI, README,
ADMIN_GUIDE.md, seed data). Run all tests, fix failures, then give me a
checklist to test by hand before showing it to a biomedical engineer.
```

Phase 8: Do Phase 8 from SPEC.md (check the latest code is pushed to my public
GitHub repo, deploy the landing page on Vercel and give me a public link, use
neon.tech if the demo needs a database, no email in the landing page footer,
and a humanised, interactive LinkedIn post saved to Notepad). Ask me before
using my accounts. Then tell me what is still pending.

### If something goes wrong

- Paste the exact error into Claude Code and say "fix this".
- If Docker will not start on Windows, ask: "set up the project to run without Docker using a local PostgreSQL install".
- If a session gets slow, start a new one: "Read SPEC.md and DECISIONS.md, check git log, and continue from the next unfinished phase".

## Publish the landing page on Vercel

The landing page lives at `/` in the same Next.js project. Vercel hosts it free. Real hospital data never goes to Vercel: the public site runs in demo mode with invented data.

1. Push the code to GitHub (setup step 7).
2. On vercel.com sign in with GitHub, click **Add New > Project**, import the `equipcare` repo.
3. Framework preset: Next.js (auto-detected). Keep default build settings.
4. Add environment variables `DEMO_MODE=true`, `AUTH_SECRET` (random 32 characters) and `DATABASE_URL` from a free Neon or Supabase Postgres. Run `npx prisma migrate deploy` and the seed once from your PC against that database.
5. Click **Deploy**. In about two minutes you get `equipcare.vercel.app`.
6. Put the link in the GitHub repo description, README, resume and LinkedIn.
7. Every push to main redeploys automatically.

Demo mode rules: banner "Demo with sample data"; nightly database reset; invented equipment and names only.

## Principles and tech stack

- **Free and self-hosted:** MIT licence, one `docker compose up -d`, runs on a 2 GB RAM PC.
- **Phone first on the floor:** scan a QR on the device, report a fault in 20 seconds, no login for reporting.
- **Works without internet** on the hospital LAN.
- **History is permanent:** every ticket, service and calibration stays attached to the asset.
- **Hindi and English** screens.
- **No patient data** is stored at all.

| Layer | Choice |
| --- | --- |
| Frontend | Next.js 15 (App Router) + TypeScript (strict) + Tailwind CSS + shadcn/ui |
| Backend | Route handlers and server actions; Zod validation |
| Database | PostgreSQL 16 via Prisma |
| Auth | Auth.js credentials (phone + password, bcrypt), roles on User |
| QR labels | `qrcode` library, printable sheets (A4 grid and 50 x 25 mm labels) |
| Files | Local disk volume for photos and service reports (S3 optional later) |
| i18n | next-intl (en, hi) |
| Tests | Vitest, Playwright |
| Packaging | Dockerfile + docker-compose.yml: app, postgres, backup |
| Landing + demo | Vercel + Neon free Postgres |

| Env variable | Example | Purpose |
| --- | --- | --- |
| DATABASE\_URL | postgresql://equipcare:change-me@db:5432/equipcare | Database |
| AUTH\_SECRET | (random 32 bytes) | Session signing |
| APP\_URL | http://192.168.1.10:3007 | Used inside QR codes |
| UPLOAD\_DIR | /data/uploads | Photos and PDFs |
| DEMO\_MODE | false | true on Vercel |
| BACKUP\_PASSPHRASE | (strong passphrase) | Encrypts nightly backups |

## Product spec

### 1. Problem and evidence

- India's Health Ministry mapped medical equipment in 29 states and reported that between 13 and 34 percent of it was dysfunctional. The mapping covered about 7.57 lakh pieces of equipment in 29,115 health facilities, valued at roughly Rs 4,564 crore, with the dysfunctional equipment worth about Rs 1,015.74 crore ([IANS via Medical Dialogues, 21 Dec 2016](https://business.medicaldialogues.in/34-percent-medical-equipment-across-country-dysfunctional-health-ministry)).
- That mapping is from 2016 and covers government facilities, so today's numbers may differ. It still shows the scale: idle equipment is a large, recoverable waste.
- **The gap:** government programmes track equipment centrally, but a single hospital or nursing home usually has equipment lists in a spreadsheet and breakdowns reported by phone, with no due dates for preventive maintenance or calibration and no downtime figures.

### 2. Users

| Role | What they do |
| --- | --- |
| Reporter (no login) | Scans a QR on a device and reports a fault |
| Biomedical engineer (ENGINEER) | Works tickets, plans maintenance, logs service and calibration |
| Department head (HOD) | Sees own department's equipment, ticket status and downtime |
| Admin (ADMIN) | Setup, users, vendors, reports, audit pack |

### 3. Features

**MVP**

- Asset register: name, make, model, serial number, category, department and location, purchase date and cost, vendor, warranty end, AMC end, risk class (high, medium, low), photo, status (IN\_SERVICE, UNDER\_REPAIR, OUT\_OF\_SERVICE, DECOMMISSIONED). CSV import and export.
- QR label per asset; scanning opens the asset page with "Report a fault" and history.
- Breakdown tickets: reporter name and phone (optional), problem, urgency, photo; statuses OPEN, ASSIGNED, IN\_PROGRESS, WAITING\_PARTS, RESOLVED, CLOSED; time stamps feed downtime.
- Preventive maintenance (PM) and calibration schedules per asset or category: interval in days or months, checklist; the next due date is computed from the last completion.
- Due and overdue lists, work orders with checklist and sign-off, spare parts used and cost.
- Warranty and AMC expiry list: 90, 60 and 30 days before.
- Reports: uptime % per asset and department, mean time to repair, repeat failures (3 or more tickets in 90 days), cost per asset, overdue PM and calibration, equipment due for replacement (age and repair cost).
- Audit pack: one printable page per asset with full history, for NABH or inspection visits.
- CSV export, audit log.

**Later (v2+, do not build now)**

- Vendor portal, spare-part inventory with reorder, IoT or analyser status feeds, e-signature on work orders.

### 4. Data model

| Table | Fields |
| --- | --- |
| Hospital | id, name, settings JSON |
| User | id, name, phone (unique), password\_hash, role (ADMIN, ENGINEER, HOD), department\_id?, active |
| Department / Location | id, name / department\_id, name |
| Vendor | id, name, phone, email?, notes |
| Category | id, name, default\_pm\_days?, default\_cal\_days?, risk\_class |
| Asset | id, tag (unique, e.g. EQ-000123), name, make, model, serial, category\_id, department\_id, location\_id, vendor\_id?, purchase\_date?, cost\_paise?, warranty\_end?, amc\_end?, status, photo\_url?, created\_at |
| Schedule | id, asset\_id, kind (PM, CALIBRATION), interval\_days, checklist JSON, last\_done?, next\_due |
| Ticket | id, number, asset\_id, reporter\_name?, reporter\_phone?, problem, urgency (LOW, NORMAL, HIGH, CRITICAL), status, assigned\_to?, opened\_at, resolved\_at?, closed\_at?, resolution? |
| WorkOrder | id, asset\_id, ticket\_id?, schedule\_id?, kind (REPAIR, PM, CALIBRATION), done\_by, done\_at, checklist\_result JSON, cost\_paise, notes, report\_url? |
| Part | id, work\_order\_id, name, qty, cost\_paise |
| StatusPeriod | id, asset\_id, status, from\_at, to\_at? (feeds uptime) |
| AuditLog | id, actor\_user\_id?, action, entity, entity\_id, at, ip, meta JSON |

Rules:

- Ticket status moves are enforced in `src/lib/tickets.ts` and unit tested.
- When a ticket moves an asset to UNDER\_REPAIR or OUT\_OF\_SERVICE, a StatusPeriod opens; resolving closes it. Uptime % = in-service time divided by total time in the period.
- Next due = last\_done + interval; completing a PM early still resets from the actual date.
- The public fault-report endpoint is rate limited and cannot read any data.

### 5. Architecture

One Next.js app. Pure functions in `src/lib/schedule.ts`, `src/lib/uptime.ts` and `src/lib/tickets.ts`. A nightly job marks overdue items, builds expiry lists and takes an encrypted `pg_dump`. QR codes encode `APP_URL/a/<tag>`.

### 6. Screens

1. Login with language toggle.
2. Dashboard: open tickets, overdue PM and calibration, expiring warranty and AMC, uptime this month.
3. Asset list with filters and QR print sheet.
4. Asset page: details, status, tickets, schedules, work orders, parts, cost.
5. Public fault form `/a/<tag>/report`.
6. Ticket board (Kanban by status) and ticket page.
7. Schedule calendar and work order form with checklist.
8. Reports, audit pack print, CSV export; admin setup and audit log viewer.

### 7. APIs (JSON, Zod-validated)

| Method and path | Purpose | Who |
| --- | --- | --- |
| POST /api/auth/\[...nextauth\] | Log in / out | public |
| GET, POST, PATCH /api/assets | Register | ENGINEER, ADMIN (read: HOD own dept) |
| POST /api/assets/import | CSV import | ADMIN |
| POST /api/public/assets/:tag/faults | Report a fault (5 per IP per hour) | public |
| GET, PATCH /api/tickets | List and move tickets | ENGINEER, HOD (read) |
| POST /api/work-orders | Log repair, PM or calibration | ENGINEER |
| GET, POST /api/schedules | Maintenance schedules | ENGINEER, ADMIN |
| GET /api/reports/(uptime, repeat-failures, due, cost) | Reports | ENGINEER, HOD, ADMIN |
| GET /api/export/assets.csv | CSV | ADMIN |

Errors return `{ error: { code, message } }` with HTTP 400, 401, 403, 404, 409 or 429.

### 8. Security and privacy

- No patient data. Personal data is limited to staff names and phones, and an optional reporter name and phone on tickets.
- Under India's Digital Personal Data Protection Act 2023 the hospital is the data fiduciary for staff data; EquipCare keeps only what it needs and supports export and delete on request.
- The public fault form shows only the asset name and location, never cost, vendor or history. Uploaded files are type and size checked.
- bcrypt cost 12, httpOnly secure cookies, server-side role checks, security headers.
- Nightly encrypted backup kept 14 days (database and uploads).

### 9. Deployment

- **Hospital PC:** Docker Desktop or Ubuntu, 2 GB RAM. `git clone`, `cp .env.example .env`, `docker compose up -d`, `docker compose exec app npx prisma db seed`. Open `http://<server-ip>:3007`. Print QR labels and stick them on devices.
- **Landing page and demo:** Vercel with `DEMO_MODE=true`.
- **Seed:** demo hospital, 6 departments, 80 invented assets (ventilators, monitors, infusion pumps, X-ray, autoclave), 20 tickets, schedules with some overdue.

### 10. Testing and acceptance

- Unit: next-due maths, overdue detection, ticket status moves, uptime % over a month with several outages, repeat-failure detection, warranty expiry windows.
- API: every route for each role, public route rate limit.
- End to end (Playwright): scan QR, report a fault with photo, engineer resolves, uptime shows the outage; complete a PM and see the next due date move.
- **Done means:** all tests pass in CI, clean `docker compose up -d`, fault report works on a mid-range phone in under 20 seconds, screens work in Hindi, Lighthouse 90+ on the landing page.

### 11. Landing page (at `/`)

- **Hero:** "Every device working. Every service on time." Sub: "Free equipment maintenance tracker for hospitals. QR labels, fault tickets, PM and calibration due dates." Buttons: Try the live demo, Install free. Visual: a device with a QR label and an overdue list.
- **The problem:** the 13 to 34 percent dysfunctional equipment figure with source link and its 2016 date.
- **How it works:** label devices, scan to report, fix and log, see due dates.
- **Features grid:** QR labels, tickets, PM and calibration schedules, warranty and AMC alerts, uptime reports, audit pack, Hindi + English.
- **For whom:** hospitals, nursing homes, diagnostic centres, biomedical engineers.
- **Privacy:** "No patient data. Runs on your own computer."
- **Install:** 3 commands and a link to ADMIN\_GUIDE.md.
- **FAQ:** Is it free? Can I import my Excel list? Does it work for NABH audits? Can nurses report without a login?
- **Footer:** GitHub link, MIT licence, contact placeholder.
- **Design:** teal `#0F766E` and white, Inter / Noto Sans Devanagari, mobile-first.

### 12. Build phases

1. Scaffold, Prisma schema from section 4, Docker Compose, seed, health check.
2. Auth, roles, departments, locations, vendors, categories, CSV import.
3. Asset register, QR labels, public fault form, tickets with unit tests.
4. Schedules, work orders, parts, warranty and AMC alerts.
5. Reports, audit pack, CSV, audit log, backups.
6. Landing page, demo mode, Hindi translations, PWA.
7. Playwright tests, CI, README, ADMIN\_GUIDE.md, polish.
