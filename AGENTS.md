# papersearch

papersearch is a self-hosted document library. People scan on their phones or upload files on desktop, search by filename, full text and tags, and check extracted dates and fields against the original. Each workspace has its own members and documents. Document contents stay on the operator's infrastructure.

## Project structure

- Keep short, single-use logic inline with its caller. If naming a complex step improves readability, prefer a local function. Avoid splitting a short, cohesive file into one-function modules for hypothetical reuse.
- Use `.server.ts` when needed to keep server-only dependencies or logic out of the browser bundle. Prefer an existing module that owns the same responsibility. Create a separate file when it serves a distinct boundary, supports actual reuse across modules, or makes a complex file easier to follow.
- Keep executable code under each workspace's `src/` and tests and fixtures under `test/`. Keep manifests, configuration and documentation at the package root. Migrations, translations, assets and benchmark data have dedicated directories. Update exports, TypeScript includes, Docker commands and scripts when moving files.
- Declare each import in the consuming workspace. Use public package exports and keep dependencies directional. Each workspace inherits the root Biome configuration.
- Run the dashboard and API with Portless at `dashboard.papersearch.localhost` and `api.papersearch.localhost`.
- Use Expo Router in `apps/mobile/src/app/`. Put tab screens in `(tabs)/`, reusable views in `components/` and Effect code in `libs/`. Keep camera and file selection in `libs/scanner.ts` and native HTTP in `libs/api.ts`. Web sessions use HttpOnly cookies. Mobile uses signed bearer tokens in SecureStore.
- The worker owns job orchestration, progress, resumption and atomic writes. The AI package owns local OCR, classification, evidence checks and optional models. Keep database access and HTTP routes out of AI.
- Contracts define shared schemas. The db, storage, auth and bullmq packages encapsulate external systems. Queue owns shared job and cleanup operations.

## Effect and TypeScript

- Use the same stable Effect version throughout. Check upgrades with `bun info effect version`, update all affected manifests together and review `bun.lock`.
- Define services with `Context.Service<Name>()("papersearch/Name", { make: Effect.gen(function* () { ... }) })`. Resolve dependencies inside make. Expose `static readonly layer = Layer.effect(this, this.make)`, provide dependencies with Layer.provide and export the live layer as NameLive.
- Write operations directly with named `Effect.fn` generators. Use `yield*` for steps and `Effect.gen` for programs and initialization. Bind shared operations with `Effect.provideService` where needed. Keep straightforward code inline and avoid redundant wrappers. Pure calculations can use Effect.sync.
- Wrap one foreign call per adapter in Effect.tryPromise, Effect.try or Effect.callback. Forward abort signals. Manage resources with Effect.acquireRelease and Effect.scoped. Run effects only at entry points such as HTTP, BullMQ, framework callbacks and tests.
- Define domain errors with Data.TaggedError in the owning workspace's `src/error.ts`. Use the error channel and translate expected errors to stable HTTP codes. Ignore failures only for documented recovery, such as a failed enqueue after persisting queued state.
- Read settings with Effect Config, including Config.String, Config.Int, Config.schema and Config.Redacted. Unwrap secrets only at validation or driver boundaries. Never log tokens, connection strings, file contents or model responses.
- Validate unknown HTTP, job, JSON column and native process data with Schema.decodeUnknownEffect. Derive types with typeof schema.Type. Reserve Zod for TanStack Start server function validators and forms that share those schemas. Keep dynamic local inference schema validation in the provider.
- Use domain names. Declare one variable per statement. Avoid nested conditions and long inline SQL.
- Leave one blank line between every logical block of code. Treat each multiline declaration and each guard clause as its own block. Closely related single-line variable declarations may form one block. Separate validation, data access, decisions and results with a blank line.

## Data and processing

- Check membership before every document access. Scope all queries to the workspace, including previews, downloads, search, related documents and deletion. A document ID alone is insufficient.
- PostgreSQL owns job state. Define Drizzle tables in `packages/db/src/schema/` and export them through `schema.ts`. Use pgEnum for finite values such as status, stage and retry mode. Share values with contracts. Hide deleting rows from lists.
- Store the encrypted original before switching to queued. Jobs contain only ID and revision. Guard writes against stale revisions. Preserve saved pages and useful results after partial failures. Delete objects before removing the marked record.
- Treat extracted text and model output as untrusted. Support values with page and text evidence. Never download models during jobs or forward documents to external services.

## Dashboard

- Pass Zod schemas directly to createServerFn().validator(...) for cleaner, more readable input validation. Reuse the same schema for the corresponding form when practical.

- Keep the workspace and navigation on the left, search and collection in the middle and deadlines or the inspector on the right. Selection updates the inspector. Gallery and list views share documents and actions.
- Verify sessions in beforeLoad in `routes/_workspace.tsx`. Keep page-specific logic and markup in `routes/_workspace/`. Documents live at `/`, deadlines at `/deadlines`, processing at `/processing` and disabled chat at `/chat`. Use links for deep links and browser history.
- Share repeated components through `components/`, `library/` and `@papersearch/ui`. Use Tailwind utilities and the theme in `src/style.css`. Never hand-edit generated Paraglide files or routeTree.gen.ts.
- Use warm grays, subtle separators, system fonts and orange accents for important actions and selection. Check both themes, keyboard focus and accessible icon names. Update messages/de.json and messages/en.json together.
- Show measured upload progress followed by real processing stages. Make deadlines verifiable against the source. Confirm permanent deletion with the filename and its impact on all members.

## Verification

1. Run `bun run check` and `bun run test`. Run `bun run build` after client or entry point changes. Verify changed dashboard routes by direct navigation and browser Back.
2. Generate schema changes with `bunx drizzle-kit generate --dialect=postgresql --schema=./packages/db/src/schema.ts --out=./packages/db/migrations`. Review SQL, defaults, existing values and the snapshot. Test migrations against empty and populated test databases.
3. Run `bun run test:integration` only with local test data. It requires the dashboard, API, worker, PostgreSQL, Redis and MinIO, creates accounts and deletes test documents. See `packages/ai/README.md` for OCR, E5 and Qwen setup.
