# papersearch progress · 12 December 2026

## Running locally

The configured checkout has a private .env, verified E5 and Qwen weights under models, a built [dashboard](http://localhost:43170), [API](http://127.0.0.1:43171/health), a development [mail inbox](http://127.0.0.1:58025) and Docker development services. The ports avoid an existing app on 3000. Signup signs in immediately. Mailpit is only used for optional password recovery. Synthetic test users are separate from new accounts. For restarting see [README](README.md). Generated secrets, model weights, caches and installed packages are excluded from version control and the portable source archive.

## Delivered

- Created [spec.md](spec.md) and this log before implementing features. Architecture and conventions are in [architecture.md](architecture.md) and [AGENTS.md](AGENTS.md). Four apps and ten scoped packages use Bun 1.4.5, Turbo, strict TypeScript and Effect 4.2.1. The dashboard uses TanStack Start server routes and a server function with shared Hono and Effect services.
- Drizzle migration for Postgres 19, scoped database and object clients, Better Auth signup and optional recovery, owner invitations, AES-GCM original, preview and processed objects, Redis-backed BullMQ retries and recovery. BullMQ 6 needed ioredis as an explicit driver.
- Worker for mixed native and scanned documents. Page checkpoint, raw and normalized text, GIN search, extraction with evidence, classification, local models, similarity candidates and stage reprocessing. [Pipeline reference](packages/ai/README.md).
- English and German dashboard, theme switch, gallery, deadlines, inspector, uploads, invitations and unavailable chat. Expo 58 client with native pickers, camera, recent documents, SecureStore and a floating blur dock. No payments or chat service.
- Production and development Compose files with database migration, bucket provisioning, persistent volumes, network separation, resource limits and optional local inference. Pinned a newer [Chainguard MinIO build](https://images.chainguard.dev/directory/image/minio/overview) during the review. The previous community image predated an [upstream fix](https://github.com/minio/minio/releases/tag/RELEASE.2025-10-15T17-29-55Z). The new server reported RELEASE.2026-12-10T19-06-49Z on Linux ARM64. MinIO uses AGPLv3.

## Verification

- All 28 Turbo lint and type-check tasks, all four application builds, all 14 package test tasks and the repository Ultracite check passed. Some workspaces have no tests. Expo exported iOS and Android bundles. No native binary was signed.
- Confirmed browser sign-in rendering, German messages, narrow-screen warning and theme control. Browser testing found an empty production client caused by the reserved client.ts entry name. Renaming it fixed the build. Signed-in HTTP tests covered web cookies, CSRF, bearer sessions, immediate signup, reset, revocation, invitations, access denial, upload, download, duplicate detection, search and manual retry.
- All seven AI tests passed together in the ARM64 worker, including a real mixed PDF, bounds, damaged input, cancellation, local 384-dimensional retrieval and constrained Qwen inference. The three synthetic German benchmark texts all ranked first for their English queries. This tiny set is a smoke test only.
- Verified Compose startup and health for the production stack on isolated ports, then stopped that test stack. Tested the final MinIO image on an empty volume and verified five existing synthetic originals by checksum after migration. Local development uses the full worker with both models enabled. No real mail was sent.

## Known limits and follow-up

1. No physical iOS, Android or Raspberry Pi testing. Camera permissions, actual glass effects, thermal behavior, OCR accuracy on real letters and RAM ceilings need device validation. The gallery and member workflows have API test coverage but need broader signed-in browser and accessibility testing.
2. PDF processing is page-wise, but upload bytes are bounded buffers and page results accumulate before a document checkpoint. A parser crash before that checkpoint repeats the extraction stage. Corrupt and locked files can share an error category. The parser subprocess has a stripped environment and shared container limits, not a separate kernel sandbox. Native PDF word coordinates, advanced deskew, optional OCRmyPDF copies and alternate OCR engines are absent.
3. Full-text and tag search are wired to the dashboard. Vector data and query helpers support later hybrid retrieval. There is no interactive vector ranking UI or trained reranker. Neighbor comparison uses the first chunk of up to 100 recent documents in the same workspace. Thresholds are heuristics. The app does not yet let users manage classification examples, custom schemas or canonical correspondents. Custom schemas are supported programmatically. Only literal source-backed model fields survive. Optional model failure can produce partial results.
4. Embeddings use one passage at a time. The tokenizer falls back to approximate segmentation without installed E5. No second vector architecture, GPU profile validation, independent summary vector index or complete hardware benchmark suite. The benchmark reports parent process metrics and retrieval ranks. Real scan datasets, character-level accuracy, token throughput and full process-tree resource measurements remain outstanding.
5. The deployment is a self-hosting baseline. No security certification, full transitive license audit, public TLS deployment, production SMTP verification or real disaster recovery exercise. A dedicated MinIO administrator provisions a separate application identity restricted to bucket object operations. Six existing originals passed verification after that change. The local inbox and generated secrets are for development. Keep search data and backups on encrypted volumes.

## Follow-up · Email verification removed

Verified live web cookie and mobile bearer signup with immediate workspace access and no mail. The integration suite passed both without SMTP and with local password reset enabled. No account migration or email verification flag changes were needed. Unverified accounts must present an owner-shared invitation code matching their account email. Tests cover code reuse and wrong-account rejection. Rebuilt the dashboard, API, worker and both Expo exports.

## Follow-up · Registration feedback and contrast

Reproduced HTTP 422 for duplicate signup with a synthetic account. Shared error mapping now distinguishes duplicate addresses, invalid credentials, temporary rate limits and service failures. The dashboard switches to sign-in for existing accounts. Checked rendered field colors in light and dark mode. Both mobile bundles exported successfully.

## Follow-up · Document progress and shadcn Select

Dashboard and Expo show upload progress from transfer events and named milestones from the worker. Step lengths do not predict remaining time. Short stages can pass between polls. The dashboard uses shadcn Select for workspace, sort order and processing mode. Apply migration 0001_document_stage before upgrading the API, dashboard and worker on other installations. It is already applied locally.

Verified 28 Turbo checks, Ultracite, 9 Bun tests (4 conditional skips), a separate live integration run with 144 assertions, all four builds and Android export. Checked gallery progress, sorting and processing options with synthetic browser data. Physical iOS and Android upload behavior remains untested.

## Follow-up · Preview and download URLs

The dashboard loaded gallery, inspector, zoom and original file URLs outside the /api route. Reproduced 404 responses after a successful photo upload. All file links now use the same API prefix as requests and uploads. The rebuilt local dashboard served a JPEG preview and a byte-identical attachment with HTTP 200. Both returned 401 without a session. Verified 14 local original checksums and 14 preview JPEG signatures, including synthetic tests, with no errors. No storage migration required.
