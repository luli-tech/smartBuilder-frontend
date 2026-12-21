# SmartBuilder frontend

The Next.js control panel for SmartBuilder, a mobile CI/CD platform that builds
Flutter and React Native Android/iOS applications through GitHub Actions.

## Product flow

The application lets an authenticated user:

- connect GitHub through a GitHub App without supplying a personal token;
- select an installed repository and configure its CI/CD files automatically;
- choose Flutter or React Native and use repository-detected toolchain versions
  or explicit overrides;
- dispatch Android APK/AAB and iOS builds;
- follow jobs, steps, and logs in SmartBuilder;
- retry failed builds or cancel queued/running builds;
- download direct packages or GitHub's original ZIP archive;
- configure Android/iOS signing; and
- optionally publish to Google Play or App Store Connect.

The browser never calls the Go API cross-origin directly. The Next.js route at
`/api/v1/*` proxies requests and HTTP-only session cookies to the server-side
`SMARTBUILDER_API_URL`.

## Stack

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS 4 and component-level CSS
- Base UI and Lucide icons
- Vercel Analytics
- pnpm 12

## Structure

```text
apps/web/
├── app/
│   ├── api/v1/[...path]/route.ts  # same-origin backend proxy
│   ├── components/                # workspace and authentication UI
│   ├── sign-in/                   # authentication routes
│   ├── sign-up/
│   ├── forgot-password/
│   ├── reset-password/
│   ├── globals.css
│   └── page.tsx
└── lib/
    └── api.ts                     # typed backend client and domain models
```

## Local development

### Requirements

- Node.js 20 or newer
- pnpm 12
- The SmartBuilder Go API running on port 8080

Start the backend stack:

```bash
cd ../Smartbuilder-Backend
cp .env.example .env
docker compose up --build
```

Start the frontend:

```bash
cp .env.example .env.local
pnpm install
pnpm dev
```

Open `http://localhost:3000/sign-up`, create an account, and continue through
the GitHub connection flow.

## Configuration

The frontend has one required server-side variable:

```env
SMARTBUILDER_API_URL=http://127.0.0.1:8080
```

Do not expose backend secrets or GitHub App credentials to the browser. They
belong on the Go backend only.

For production on Vercel, use the public backend origin:

```env
SMARTBUILDER_API_URL=https://YOUR_BACKEND_HOST
```

Apply it to the desired Vercel environments and redeploy. Configure the backend
with the matching frontend URL in `ALLOWED_ORIGINS` and
`GITHUB_OAUTH_REDIRECT_URL`.

## Pages and behavior

| Area | Behavior |
| --- | --- |
| Overview | Workspace totals, recent projects, and recent builds |
| Projects | Connected repositories and complete per-project setup |
| New project | GitHub repository selection and automatic CI/CD setup |
| Builds | Auto-refreshing history for the signed-in workspace |
| Build details | Execution graph, step logs, retry, cancel, and GitHub link |
| Workflows | Connected workflow overview |
| Artifacts | Direct APK/AAB/IPA and original ZIP downloads |
| Deployments | Store publishing history |
| Settings | GitHub connection and workspace configuration |

Queued and running build pages poll the API for progress. Cancel is displayed
only while a build is active; retry is displayed for a failed build. The API
still enforces valid transitions, so hiding a control is not the security
boundary.

## Signing and publishing UX

Project details contain separate release configuration for Android and iOS.
Credential files are read in the browser, base64-encoded for the request, and
sent to the backend over HTTPS. The backend uploads them as encrypted GitHub
Actions secrets and stores only readiness metadata.

Starting a build offers two independent choices:

- **Build only** — produce artifacts without uploading to a store.
- **Build and publish** — sign and upload after a successful build. This choice
  is enabled only when the selected platform's release configuration is ready.

## Deployment on Vercel

1. Import this repository into Vercel.
2. Keep the repository root as the project root.
3. Let Vercel detect Next.js.
4. Add `SMARTBUILDER_API_URL` under Environment Variables.
5. Deploy.
6. Add the final Vercel domain to the backend's `ALLOWED_ORIGINS`.
7. Register
   `https://YOUR_DOMAIN/api/v1/integrations/github/oauth/callback` in the
   GitHub App and backend configuration.

The GitHub webhook URL points to the Go backend, not the frontend.

## Checks

```bash
pnpm build
```

The build includes TypeScript validation. Run it before pushing UI or API-client
changes.

## Backend documentation

The companion backend repository contains the full platform architecture,
environment reference, GitHub App setup, build lifecycle, signing, publishing,
deployment, security, API, and troubleshooting documentation in
`docs/platform-guide.md`. Lower-level GitHub Actions setup is in
`docs/cicd.md`.
