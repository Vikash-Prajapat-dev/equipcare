# EquipCare

Free, open-source medical equipment asset and maintenance tracker for hospitals.
MIT licence. The full plan is in [`Spec.md`](Spec.md). **Status: Phase 1 of 7.**

## Run it

Needs Docker Desktop (or Docker Engine with Compose).

```sh
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
docker compose up -d --build
docker compose exec app npx prisma db seed
```

Open <http://localhost:3007>. The health check is at
<http://localhost:3007/api/health>.

Change `POSTGRES_PASSWORD` (and the same password in `DATABASE_URL`) in `.env`
before the first start if the computer will hold real data.

## Develop

```sh
npm install
npm test
npm run typecheck
npm run lint
```
