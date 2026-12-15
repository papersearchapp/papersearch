FROM oven/bun:1.4.5 AS bun
FROM node:24.14.0-bookworm-slim AS build
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app
COPY . .
RUN bun install --frozen-lockfile && cd apps/dashboard && bun run build
FROM bun AS release
WORKDIR /app
COPY --from=build /app/apps/dashboard/.output ./.output
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
USER bun
CMD ["bun",".output/server/index.mjs"]
