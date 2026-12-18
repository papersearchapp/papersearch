---
title: Local setup
description: Run Papersearch locally with Bun, Docker Compose and Portless. Check API health and verify the OCR worker with a sample upload.
---

Install Bun 1.4.5, Node.js 24 or newer and Docker Compose v2. Start Docker, then run these commands from the root of a fresh [Papersearch checkout](/project/#source-code).

```sh
bun install --frozen-lockfile
bun docker/src/init.ts
bun run infra
bun run dev
```

Skip the initializer if you already have a configured `.env`. Keep your existing `FILE_KEY` to retain access to encrypted originals.

## Verify the installation

Open the [API health endpoint](https://api.papersearch.localhost/health), then create an account in the [dashboard](https://dashboard.papersearch.localhost). [Upload a sample file](/capture/) and check **Processing** to verify the worker can read it.

Before deploying a shared library, review [hosting](/hosting/) and [backup and restore](/backup/).
