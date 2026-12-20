# SmartBuilder Frontend

The Next.js dashboard for the SmartBuilder Go/MongoDB backend.

## Local development

Start MongoDB, Redis, and the API first:

```bash
cd ../Smartbuilder-Backend
docker compose up -d mongodb redis
GITHUB_WEBHOOK_SECRET=local-development-secret go run ./cmd/api
```

Then start the frontend:

```bash
cd ../SmartBuilder-frontend
cp .env.example .env.local
pnpm dev
```

Open `http://localhost:3000/sign-up`, create an account, and the dashboard will load the account's MongoDB-backed workspace. The Next route at `/api/v1/*` proxies browser requests and session cookies to the Go API configured by `SMARTBUILDER_API_URL`.

## Checks

```bash
pnpm exec tsc --noEmit -p apps/web/tsconfig.json
pnpm build
```
# smartBuilder
# smartBuilder
