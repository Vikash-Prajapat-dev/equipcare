# EquipCare

Free, open-source medical equipment asset and maintenance tracker for hospitals.
Keep every device working and every service on time.

- **QR labels:** scan one to report a fault in seconds, with no login.
- **Fault tickets** from report to closed, with times that feed uptime.
- **Maintenance and calibration** schedules, checklists, overdue lists.
- **Warranty and AMC** alerts 90, 60 and 30 days before.
- **Reports and audit pack:** uptime, repeat failures, cost, printable history.
- **English and Hindi**, built for phones, works on a hospital network without
  internet. No patient data.

**Live demo** (invented data, reset every night): <https://equipcare-two.vercel.app>
Log in with a number shown on the login page. Please do not type real names.

MIT licence. The full plan is in [`Spec.md`](Spec.md), and choices made along the
way are in [`DECISIONS.md`](DECISIONS.md).

## Run it

Needs Docker Desktop (or Docker Engine with Compose).

```sh
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
docker compose up -d --build
```

Then choose one:

```sh
# Try it with invented demo data (prints a password for the demo logins)
docker compose exec app npx prisma db seed

# Start empty, for a real hospital (prints the admin's password)
docker compose exec app npm run create-admin -- --phone 9876543210 --name "Your Name" --hospital "Your Hospital"
```

Open <http://localhost:3007> and log in at <http://localhost:3007/login>. The
health check is at <http://localhost:3007/api/health>.

**Installing it in a hospital?** Follow [`ADMIN_GUIDE.md`](ADMIN_GUIDE.md): the
settings to change first, QR labels, users, backups, restore and updates.

The demo data is one invented hospital: 6 departments, 80 pieces of equipment,
20 fault tickets and their maintenance schedules, some overdue. Dates are set
relative to the day you load it.

## Public demo

With `DEMO_MODE=true` the app shows a "sample data" banner and the demo logins,
and switches off file uploads and changes to users and passwords. Seed it with a
`SEED_PASSWORD` you are happy to publish. `npm run demo:reset` wipes and reseeds
it; it refuses any database holding real data. The GitHub workflow
`demo-reset.yml` runs this every night once its two secrets are set.

## Develop

Needs Node 22.

```sh
npm install
npm test                 # unit and API role tests (Vitest)
npm run typecheck
npm run lint
```

On Windows, add packages with `npx npm@10 install`, so that `package-lock.json`
stays readable by the Node 22 image.

### End-to-end tests

```sh
npx playwright install chromium    # once
npm run test:e2e
```

This builds a throwaway copy of the app on <http://127.0.0.1:3917> with its
database in memory, loads the demo data, runs the Playwright tests on a
phone-sized screen and removes the copy. It does not touch your own data. Set
`E2E_KEEP=1` to leave the copy running afterwards.

GitHub Actions runs all of the above on every push to `main` and every pull
request ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

### Layout

| Path | What is there |
| --- | --- |
| `src/app` | Screens and API routes (Next.js App Router) |
| `src/lib` | Rules and database work; `schedule.ts`, `uptime.ts`, `tickets.ts` are pure functions |
| `src/messages` | English and Hindi text |
| `prisma` | Schema, migrations, seed data |
| `e2e` | End-to-end tests |
| `docker` | Start script and backup container |
