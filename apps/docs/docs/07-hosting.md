---
title: Hosting
description: Self-host Papersearch with Docker Compose. Configure secrets, HTTPS, reverse proxy routing, storage and optional email recovery.
---

Review the [system architecture](/architecture/) to see which services store documents and which process uploads.

Use a separate installation and secrets for production. Run `bun docker/src/init.ts` from a fresh [checkout](/setup/) to generate `.env` and replace PUBLIC_URL with the exact HTTPS dashboard origin. Leave SMTP_URL and MAIL_FROM empty to disable email recovery. For optional password resets set SMTP_URL to a TLS-enabled relay reachable from the containers and MAIL_FROM to a valid sender. Choose unused DASHBOARD_PORT and API_PORT if necessary. Preserve the generated hex format for the database password.

```sh
docker compose config --quiet
docker compose up -d --build
docker compose ps -a
```

The one-shot bucket and migrate containers should exit successfully. The API and dashboard bind only to loopback. Reverse proxy the dashboard and the mobile API on separate HTTPS hosts. Forward the original Host and scheme, **overwrite X-Real-IP with the actual client IP**, disable request-body and sensitive URL logging, limit uploads to MAX_BYTES plus multipart overhead and enforce edge rate limits. Never expose database ports. On both hosts, route `/api/auth/*` to the dashboard port for Better Auth, including OAuth callbacks and password reset links. Forward the remaining `/api/*` requests to the API port with the full path and cookies intact. Forward all other paths, including TanStack server functions, to the dashboard port. Browsers must use the dashboard origin. No cross-origin browser clients are enabled.

Use encrypted disks and backups. Passwords are one-way Argon2id hashes. Signed web sessions use HttpOnly SameSite=Lax cookies with Secure on HTTPS. Expo keeps signed bearer credentials in SecureStore. Logout revokes the active session. Password reset revokes existing sessions. Files, thumbnails and processed JSON are encrypted with AES-256-GCM using a random nonce per write and the workspace object path as authenticated data. The application serves files through authenticated membership checks. Database operators can read account data, extracted text, filenames, vectors, metadata and indexes. This enables full-text search. Keep FILE_KEY outside the database and object store. Losing it loses access to all encrypted files. Changing it requires an explicit re-encryption migration. MinIO uses a separate storage-admin password. The app user can only get, put and delete objects within papersearch. Before public deployment, review native parser isolation and audit the pinned images and advisories.

For schema edits run `bunx drizzle-kit generate --dialect=postgresql --schema=./packages/db/src/schema.ts --out=./packages/db/migrations`. Inspect the SQL. Use `bun run migrate` against local development or `docker compose run --rm migrate` for hosting. Back up before upgrading.

[Back up and restore your installation](/backup/).
