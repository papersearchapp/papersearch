FROM oven/bun:1.4.5 AS deps
WORKDIR /app
COPY . .
RUN bun install --frozen-lockfile --production
FROM oven/bun:1.4.5
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils tesseract-ocr tesseract-ocr-eng tesseract-ocr-deu tesseract-ocr-osd python3 python3-pil python3-venv tini && rm -rf /var/lib/apt/lists/*
ARG SEMANTIC=0
RUN python3 -m venv --system-site-packages /opt/ai && if [ "$SEMANTIC" = 1 ]; then /opt/ai/bin/pip install --no-cache-dir onnxruntime==1.23.2 tokenizers==0.22.1; fi
ENV PATH="/opt/ai/bin:$PATH" OMP_THREAD_LIMIT=2
WORKDIR /app
COPY --from=deps /app .
USER bun
ENTRYPOINT ["tini","-g","--"]
CMD ["bun","apps/worker/src/index.ts"]
