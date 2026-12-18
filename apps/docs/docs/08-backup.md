---
title: Backup and restore
description: Back up PostgreSQL and MinIO together, preserve the original encryption key and restore a Papersearch library into empty volumes.
---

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
