# Papersearch guide

## System architecture

The dashboard and mobile API share authentication, workspace checks and document services. A separate worker processes uploads in the background.

## Document lifecycle

The backend accepts the upload before OCR finishes. Once the worker saves the extracted text, users can search it alongside filenames and tags.

## Local development

Use Bun 1.4.5, Node 24 or newer for Vite and Expo, and Docker Compose v2. From a new checkout run the following.

```sh
bun install --frozen-lockfile
bun docker/src/init.ts
bun run infra
bun run dev
```

The initializer writes independent random secrets to a new mode-0600 .env and refuses to replace an existing one. Skip initialization in a configured checkout. Keep the keys when rebuilding. The infrastructure command starts private storage, Postgres, Redis and a containerized OCR worker. It applies migrations before worker startup. Turbo runs the dashboard and API directly on the host. For a checkout with both local models enabled use `bun run infra:ai` instead of `bun run infra`.

The website reads the language from the `PARAGLIDE_LOCALE` cookie and defaults to German. Both languages use the same paths. Run `bun run build` and `bun run start` in `apps/www` to serve the Node build. Forward POST requests and cookies through the proxy and respect the private cache headers on HTML responses.

The [documentation](https://docs.papersearch.localhost) runs with `bun run dev`. Edit the Markdown files in `apps/docs/docs`. Production builds default to `https://docs.papersearch.app` and `https://papersearch.app`. For another domain, set `PUBLIC_DOCS_URL` and `PUBLIC_WWW_URL` to the corresponding HTTPS origins before building both apps.

Run `bun run build` and `bun run audit` in `apps/docs` with the docs dev server stopped. Publish the entire `apps/docs/dist` directory at the root of the docs host, including `.well-known/`. Preserve Blume’s `_headers` rules on hosts that support them. Verify the deployed site with `bun run audit --url https://docs.papersearch.app` and submit `/sitemap.xml` to search engines.

Use the project-local Portless version with `bunx portless`. If an older global proxy misses new routes, restart the proxy with the project version.

Open [the dashboard](https://dashboard.papersearch.localhost) and create an account with at least twelve password characters. Signup signs you in immediately. Existing accounts can also sign in without email verification. No email provider is required. Password resets are disabled by default. To enable them, configure `SMTP_URL` and `MAIL_FROM` in `.env`.

To invite a member, enter their email in Members and share the generated one-time code through a trusted channel. They sign in with that address and enter the code under Join workspace. Codes expire in seven days. Creating another code for the same address invalidates the previous one. Previously verified accounts can still accept invitations directly in the sidebar. An unverified email alone never grants access to a shared workspace.

Drop a PDF, JPEG, PNG, TIFF, WebP or UTF-8 text file into the library. Select an item to inspect the first page, full text, evidence and processing status, download the original or run a stage again. Search uses the filename, tags and PostgreSQL full-text index. Check detected dates against the original. The chat composer is intentionally unavailable.

The [API health endpoint](https://api.papersearch.localhost/health) runs independently. TanStack Query calls the server functions in `apps/dashboard/src/lib/`. They validate inputs with Zod before using the dashboard’s Effect runtime. Session checks use the auth package directly. Other calls go to Hono over loopback on port 43172 in development or via `INTERNAL_API_URL` in Docker Compose. The Nitro Vite plugin forwards direct `/api/` requests for previews, downloads and password reset links.

Run `cd apps/mobile && bun run dev` for Expo. In development the iOS simulator uses 127.0.0.1 and Android uses 10.0.2.2 on port 43172. Use the Scan tab to capture or import a file and the Documents tab to track processing. For physical devices and release builds set EXPO_PUBLIC_API_URL to the HTTPS API origin without a trailing slash before starting Expo or exporting. Terminate TLS in a reverse proxy. Use a development build with the configured camera and library permissions. Tap the workspace name to cycle through memberships. Pull to refresh. Account recovery is on the website.

Stop the local servers with Ctrl+C and stop the development services with the following command. This retains volumes.

```sh
docker compose -f docker-compose.dev.yml -f docker/worker.yml -f docker/dev-ready.yml --profile processing --profile llm stop
```

## Local observability

Telemetry is enabled by default. Set `TELEMETRY=false` in the root `.env` to disable traces, metrics and telemetry logs (including console events) in the API, dashboard server and worker. Restart development servers and rerun your Compose startup command to apply the change. ClickStack still starts and retains existing data.

The development and hosting stacks start [ClickStack](http://127.0.0.1:18080/) with persistent ClickHouse and MongoDB volumes. Register the first local UI account there. Keep this port private. For a remote installation, use an SSH tunnel to loopback. Set `CLICKSTACK_PORT` to change the UI port. The development collector listens on `127.0.0.1:14318`. In hosting, only containers on the private telemetry network can submit OTLP. Both use authenticated HTTP.

New installations get separate ingestion and session secrets from `bun docker/src/init.ts`. If upgrading an existing installation, run this once at the repository root to append missing settings without printing or replacing secrets. Restart the services and development servers afterward.

```sh
chmod 600 .env
for key in CLICKSTACK_API_KEY CLICKSTACK_SESSION_SECRET; do
  grep -q "^${key}=" .env || printf '\n%s=%s\n' "$key" "$(openssl rand -hex 32)" >> .env
done
grep -q '^OTEL_EXPORTER_OTLP_ENDPOINT=' .env || printf '\nOTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:14318\n' >> .env
```

Filter Logs and Traces by `papersearch-dashboard`, `papersearch-api` or `papersearch-worker`. Follow a request log's trace ID to its package spans. The dashboard instruments server requests and session checks. The browser never receives an ingestion key. Worker attempts start independent traces so queue payloads remain limited to document ID and revision. The `papersearch.operation.duration` histogram records milliseconds, operation counts and outcomes. The signal tables have a seven-day TTL. ClickHouse removes expired rows during background merges.

The export policy in [privacy.ts](packages/telemetry/src/privacy.ts) accepts fixed operations, events, HTTP methods, route templates and response codes. Keep filenames, IDs, query strings, headers, bodies, SQL, extracted text, model output and exception details out of telemetry. Test additions with `bun test packages/telemetry/test`. Without a valid local endpoint and a 64-character hexadecimal ingestion key, only approved event names and levels go to the console. During a collector outage, bounded batches may be lost. Application requests do not wait for exports.

## Hosting

Use a separate installation and secrets for production. Generate .env as above and replace PUBLIC_URL with the exact HTTPS dashboard origin. Leave SMTP_URL and MAIL_FROM empty to disable email recovery. For optional password resets set SMTP_URL to a TLS-enabled relay reachable from the containers and MAIL_FROM to a valid sender. Choose unused DASHBOARD_PORT and API_PORT if necessary. Preserve the generated hex format for the database password.

```sh
docker compose config --quiet
docker compose up -d --build
docker compose ps -a
```

The one-shot bucket and migrate containers should exit successfully. The API and dashboard bind only to loopback. Reverse proxy the dashboard and the mobile API on separate HTTPS hosts. Forward the original Host and scheme, **overwrite X-Real-IP with the actual client IP**, disable request-body and sensitive URL logging, limit uploads to MAX_BYTES plus multipart overhead and enforce edge rate limits. Never expose database ports. On the dashboard host, forward /api/* directly to the API port with the full path and cookies intact. Forward all other paths, including TanStack server functions, to the dashboard port. Browsers must use the dashboard origin. No cross-origin browser clients are enabled.

Use encrypted disks and backups. Passwords are one-way Argon2id hashes. Signed web sessions use HttpOnly SameSite=Lax cookies with Secure on HTTPS. Expo keeps signed bearer credentials in SecureStore. Logout revokes the active session. Password reset revokes existing sessions. Files, thumbnails and processed JSON are encrypted with AES-256-GCM using a random nonce per write and the workspace object path as authenticated data. The application serves files through authenticated membership checks. Database operators can read account data, extracted text, filenames, vectors, metadata and indexes. This enables full-text search. Keep FILE_KEY outside the database and object store. Losing it loses access to all encrypted files. Changing it requires an explicit re-encryption migration. MinIO uses a separate storage-admin password. The app user can only get, put and delete objects within papersearch. Before public deployment, review native parser isolation and audit the pinned images and advisories.

For schema edits run `bunx drizzle-kit generate --dialect=postgresql --schema=./packages/db/src/schema.ts --out=./packages/db/migrations`. Inspect the SQL. Use `bun run migrate` against local development or `docker compose run --rm migrate` for hosting. Back up before upgrading.

### Backup and restore

Pause ingestion and processing to keep objects and rows consistent. Use a private, encrypted backup directory outside the checkout. The examples assume the production Compose project and a shell variable BACKUP pointing to that directory.

```sh
umask 077
docker compose stop dashboard api worker
docker compose exec -T postgres pg_dump -U papersearch -Fc papersearch > "$BACKUP/library.dump"
docker compose stop minio
docker run --rm --volumes-from "$(docker compose ps -aq minio)":ro alpine:3.22 tar -C /data -cf - . > "$BACKUP/objects.tar"
docker compose up -d
```

Save the original secrets separately in a secret manager. Restore into **new empty volumes** with the same MinIO version and original FILE_KEY. Use the same Compose project settings. Start Postgres and create the stopped MinIO container. Restore the bucket before bringing the application up. Test restoration in isolation before accepting writes.

```sh
docker compose up -d --wait postgres
docker compose create minio
docker compose exec -T postgres pg_restore -U papersearch --exit-on-error --no-owner -d papersearch < "$BACKUP/library.dump"
docker run --rm -i --volumes-from "$(docker compose ps -aq minio)" alpine:3.22 tar -C /data -xf - < "$BACKUP/objects.tar"
docker compose up -d
```

Redis is reconstructible from queued and stale running rows. Check a restored original, a thumbnail, search and retry. Inspect failed jobs manually. Use the llm profile consistently if enabled.

## Checks

```sh
bun run check
bunx ultracite check
bun run test
bun run build
bun run test:integration
```

The integration test needs the running development infrastructure, worker, API and dashboard. For an older checkout with a localhost PUBLIC_URL, use `PUBLIC_URL=https://dashboard.papersearch.localhost bun run test:integration` with Portless. It creates synthetic users and documents and captures password reset emails in memory. Do not run against production. The default Expo build exports iOS JavaScript. For Android run `cd apps/mobile && bunx expo export --platform android`. Signed native binaries require platform build credentials.
