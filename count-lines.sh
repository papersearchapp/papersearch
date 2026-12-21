#!/bin/sh
set -eu

cd "$(dirname "$0")"

# Skip generated preview apps, framework caches and the TanStack route tree.
exec cloc . \
  --exclude-dir=node_modules,dist,.git,.blume,.blume-verify,.tanstack,.output,paraglide,project.inlang,tmp,.agents,server,storybook-static,.storybook,generated,.react-email,.next,.astro,.expo,.nitro,.turbo \
  --exclude-ext=json,lock,yml,md,mdx,jsonc,log,tsbuildinfo \
  --not-match-f='^routeTree\.gen\.ts$' \
  "$@"
