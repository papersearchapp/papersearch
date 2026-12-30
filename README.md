# Pilot

Pilot provides email, Google and Apple sign-in, registration, email verification, password recovery and two-factor authentication. Signed-in users see their email address and can sign out. The dashboard serves the authentication endpoints directly.

## Development

1. Install dependencies with `bun install`.
2. Use a dedicated PostgreSQL database and Redis instance. `bun run infra` starts both locally with Docker Compose on ports 55439 and 56389. The existing environment files are unchanged. Check the target of `DATABASE_URL` before migrating. The initial migration is for a fresh database.
3. Run `bun run migrate` and `bun run dev`. The default development origin is https://dashboard.pilot.localhost. Set `DASHBOARD_DEV_ORIGIN` to match an existing registered origin. Run `bun run dev:social` to enable configured providers for this process even when the environment file disables social login.
4. Open `/auth/login`. Register the exact origin plus `/api/auth/callback/google` with Google for OAuth.

See [authentication settings](packages/auth/README.md) for provider credentials, mail, MFA and proxy settings. Shared dashboard components live in `@pilot/ui`.

Run `bun run check`, `bun run test` and `bun run build` before shipping.

## Mobile

Start the Expo app with `bun run --cwd apps/mobile dev`. The iOS simulator and Android emulator use the dashboard on port 43170 by default. On a physical device, choose your own server during onboarding and enter its reachable HTTPS origin. Mobile uses email and password. Google and Apple sign-in are available on the web.
