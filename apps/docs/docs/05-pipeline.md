---
title: Document pipeline
description: Follow a Papersearch upload from encrypted storage through OCR, field extraction and indexing to review against the original page.
---

1. **Upload.** The API saves the encrypted original before queuing the document. You can leave the upload screen once the transfer finishes.
2. **Read the pages.** The worker extracts embedded text or runs optical character recognition on scanned pages. It saves completed pages so processing can resume after an interruption.
3. **Extract and index.** The worker identifies fields and dates, checks their source text and prepares the document for search. [Local models](/models/) are optional.
4. **Review.** [Search for the document](/search/) and compare extracted values against the original page.

Open **Processing** to check progress if a newly uploaded file does not appear in full-text results.
