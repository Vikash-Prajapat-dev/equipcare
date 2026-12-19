# EquipCare

Free, open-source medical equipment asset and maintenance tracker for hospitals.
MIT licence. The full plan is in [`Spec.md`](Spec.md). **Status: Phase 6 of 7.**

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

Log in at <http://localhost:3007/login>. If an admin forgets the password, run
the `create-admin` command with `--phone` and `--reset`.

Open <http://localhost:3007>. The health check is at
<http://localhost:3007/api/health>.

Change `POSTGRES_PASSWORD` (and the same password in `DATABASE_URL`) in `.env`
before the first start if the computer will hold real data.

## QR labels on your network

Before printing labels, set `APP_URL` in `.env` to this computer's address on the
hospital network, for example `http://192.168.1.10:3007`, then run
`docker compose up -d`. The codes contain that address, so give the computer a
fixed IP address first. Print from **Equipment > Print QR labels**.

Anyone who can reach the server can report a fault by scanning a label. The
limit is 5 reports an hour from one address for each device, and 100 an hour in
total.

## Phones

Staff can scan a label with the phone's own camera, or open **Scan** in the app
and take a photo of the label or type its number.

Browsers give a live camera view, and let the app be installed to the home
screen, only over HTTPS (or on `localhost`). On a plain `http://` hospital
address the photo and typing options still work.

## Public demo

With `DEMO_MODE=true` the app shows a "sample data" banner and the demo logins,
and switches off file uploads and changes to users and passwords. Seed it with a
`SEED_PASSWORD` you are happy to publish. `npm run demo:reset` wipes and reseeds
it; it refuses any database holding real data. The GitHub workflow
`demo-reset.yml` runs this every night once its two secrets are set.

## Backups

Set `BACKUP_PASSPHRASE` in `.env` (12 characters or more) and run
`docker compose up -d`. **No backups are taken without it.** Keep a copy of the
passphrase away from this computer: nobody can read the backups without it.

Each night at 2 am, or when the computer is next on, the database and uploads are
written to the `backups` folder as one encrypted file, and kept 14 days. Copy
that folder to another computer or a USB drive regularly: a backup on the same
disk does not survive the disk. The admin's dashboard warns when backups stop.

```sh
docker compose run --rm backup now     # back up immediately
docker compose run --rm backup list
docker compose stop app
docker compose run --rm backup restore equipcare-YYYYMMDD-HHMMSS.tar.gpg --yes
docker compose up -d
```

A restore keeps the records it replaces, in a database named
`before_restore_<time>`.

## Develop

```sh
npm install
npm test
npm run typecheck
npm run lint
```
