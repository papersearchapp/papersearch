---
title: System architecture
description: See how the dashboard, mobile app, API and worker use PostgreSQL, Redis and MinIO to store and process workspace documents.
---

The dashboard and mobile app use the same API. The API checks workspace membership before it serves a document, preview or search result.

## Where documents live

MinIO stores encrypted originals and previews. PostgreSQL stores workspace membership, document metadata, extracted text and processing progress. A [backup](/backup/) needs both stores and the original encryption key.

## Background work

Redis carries jobs to a separate worker. Each job identifies a document and its revision. The worker reads the original from storage and saves [processing results](/pipeline/) in stages.
