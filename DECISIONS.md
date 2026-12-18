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

## To settle later

- Section 8 mentions deleting staff data on request, while history is permanent.
  Plan: deactivate the user and blank their name and phone (Phase 2).
