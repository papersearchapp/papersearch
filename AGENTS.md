# Pilot

Pilot currently provides authentication and a protected account page. Keep existing environment files unchanged.

## Project structure

- Keep short, single-use logic inline with its caller. If naming a complex step improves readability, prefer a local function. Avoid splitting a short, cohesive file into one-function modules for hypothetical reuse.
- Use `.server.ts` when needed to keep server-only dependencies or logic out of the browser bundle. Prefer an existing module that owns the same responsibility. Create a separate file when it serves a distinct boundary, supports actual reuse across modules, or makes a complex file easier to follow.
- Keep executable code under each workspace's `src/` and tests and fixtures under `test/`. Keep manifests, configuration and documentation at the package root. Migrations, translations, assets and benchmark data have dedicated directories. Update exports, TypeScript includes, Docker commands and scripts when moving files.
- Declare each import in the consuming workspace. Use public package exports and keep dependencies directional. Each workspace inherits the root Biome configuration.
- Run the dashboard with Portless. Keep the existing OAuth callback origin compatible.
- The dashboard owns the login screens and HTTP routes. Keep authentication operations in packages/auth.

## Effect and TypeScript

- Use the same stable Effect version throughout. Check upgrades with `bun info effect version`, update all affected manifests together and review `bun.lock`.
- Define services with `Context.Service<Name>()("pilot/Name", { make: Effect.gen(function* () { ... }) })`. Resolve dependencies inside make. Expose `static readonly layer = Layer.effect(this, this.make)`, provide dependencies with Layer.provide and export the live layer as NameLive.
- Write operations directly with named `Effect.fn` generators. Use `yield*` for steps and `Effect.gen` for programs and initialization. Bind shared operations with `Effect.provideService` where needed. Keep straightforward code inline and avoid redundant wrappers. Pure calculations can use Effect.sync.
- Wrap one foreign call per adapter in Effect.tryPromise, Effect.try or Effect.callback. Forward abort signals. Manage resources with Effect.acquireRelease and Effect.scoped. Run effects only at entry points such as HTTP, framework callbacks and tests.
- Define domain errors with Data.TaggedError in the owning workspace's `src/error.ts`. Use the error channel and translate expected errors to stable HTTP codes. Ignore failures only for documented recovery, such as a failed enqueue after persisting queued state.
- Read settings with Effect Config, including Config.String, Config.Int, Config.schema and Config.Redacted. Unwrap secrets only at validation or driver boundaries. Never log tokens, connection strings, file contents or authentication codes.
- Validate unknown HTTP and JSON column data with Schema.decodeUnknownEffect. Derive types with typeof schema.Type. Reserve Zod for TanStack Start server function validators and forms that share those schemas.
- Use domain names. Declare one variable per statement. Avoid nested conditions and long inline SQL.
- Leave one blank line between every logical block of code. Treat each multiline declaration and each guard clause as its own block. Closely related single-line variable declarations may form one block. Separate validation, data access, decisions and results with a blank line.

## Dashboard

- Pass Zod schemas directly to createServerFn().validator(...) for cleaner, more readable input validation. Reuse the same schema for the corresponding form when practical.

- Verify sessions in beforeLoad for protected pages. Keep authentication routes under /auth and the account page at /. Use HttpOnly cookies for web sessions.
- Share repeated components through `components/` and `@pilot/ui`. Use Tailwind utilities and the theme in `src/style.css`. Never hand-edit generated Paraglide files or routeTree.gen.ts.
- Use warm grays, subtle separators, system fonts and orange accents for important actions and selection. Check both themes, keyboard focus and accessible icon names. Update messages/de.json and messages/en.json together.

## Verification

1. Run `bun run check` and `bun run test`. Run `bun run build` after client or entry point changes. Verify changed dashboard routes by direct navigation and browser Back.
2. Generate schema changes with `bunx drizzle-kit generate --dialect=postgresql --schema=./packages/db/src/schema.ts --out=./packages/db/migrations`. Review SQL, defaults, existing values and the snapshot. Test migrations against empty and populated test databases.
