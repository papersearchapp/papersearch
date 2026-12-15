FROM oven/bun:1.4.5 AS deps
WORKDIR /app
COPY . .
RUN bun install --production --frozen-lockfile
FROM oven/bun:1.4.5 AS release
WORKDIR /app
COPY --from=deps /app .
ENV NODE_ENV=production BIND_HOST=0.0.0.0 PORT=3001
USER bun
CMD ["bun","apps/api/src/index.ts"]
