export function apiPath(path: string) {
  return `/api/${path}` as const;
}

export function documentAsset(
  documentPath: string,
  asset: "thumbnail" | "original"
) {
  return apiPath(`${documentPath}/${asset}`);
}
