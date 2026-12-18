---
title: Local AI models
description: Install verified E5 and Qwen models for local inference in Papersearch and configure the worker without downloading models during jobs.
---

Papersearch runs OCR and full-text search without optional models. E5 adds embeddings for similarity, and Qwen supports local language inference. The worker never downloads models during a job.

## Install models

From the repository root, install each desired model once. The installer uses a fixed Hugging Face repository revision, checks SHA-256 before renaming files and refuses to overwrite installed files. Air-gapped hosts can copy the verified models directory in advance. Keep redistribution terms and notices with any weights you distribute.

```sh
bun docker/src/models.ts e5
bun docker/src/models.ts qwen
```

Set SEMANTIC=1 to build the worker with ONNX and tokenizers, MODEL_REVISION=761b726 for the supplied E5 model, and LOCAL_LLM=1 to enable Qwen. Use `bun run infra:ai` in development or `docker compose --profile llm up -d --build` for hosting. For E5 alone omit Qwen, leave LOCAL_LLM=0 and use the standard Compose command. The sample environment starts with OCR, extraction, keyword classification, chunking and full-text search alone. Set a new MODEL_REVISION whenever changing weights, tokenizer or pooling. Reprocess embeddings after switching.

- [Multilingual E5 Small](https://huggingface.co/intfloat/multilingual-e5-small) is MIT licensed. The installer uses the [quantized ONNX conversion](https://huggingface.co/Xenova/multilingual-e5-small/tree/761b726dd34fb83930e26aab4e9ac3899aa1fa78), with the same tokenizer digest as the upstream repository. The conversion has no distinct license field in its repository metadata. This adapter expects 384 outputs, mean pooling and normalized passage and query vectors.
- [Qwen2.5 1.5B Instruct GGUF](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) uses Apache-2.0. The sample uses Q4_K_M. LLM_FILE can select another compatible GGUF in the mounted directory. The private [llama.cpp server](https://github.com/ggml-org/llama.cpp/tree/master/tools/server) runs one slot with a 4096-token context, at most 480 generated tokens and idle unloading after 90 seconds. It receives limited excerpts. No tools are registered.
- ONNX Runtime and llama.cpp use MIT, Tesseract uses Apache-2.0 and Poppler uses GPL terms. Review distribution obligations for bundled binaries and all transitive libraries before redistributing container images. This is a dependency inventory, not legal clearance.
