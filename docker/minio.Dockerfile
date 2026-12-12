FROM busybox:1.37.0-musl AS probe
RUN mkdir /data && chown 65532:65532 /data
FROM cgr.dev/chainguard/minio@sha256:8f5871e8b468f4495c6c25abd7823e8b41dd8e74eb3c6befc0447a22bcb24ad5
COPY --from=probe /bin/busybox /usr/bin/busybox
COPY --from=probe --chown=65532:65532 /data /data
USER 65532:65532
