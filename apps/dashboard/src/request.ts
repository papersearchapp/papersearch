import { authFailure } from "@papersearch/contracts";
import { m } from "./paraglide/messages";
import { apiPath } from "./paths";
export class AuthError extends Error {
  constructor(readonly reason: ReturnType<typeof authFailure>) {
    super(m[reason]());
  }
}
export async function call(
  path: string,
  body?: FormData | Record<string, string>,
  signal?: AbortSignal
): Promise<unknown> {
  const form = body instanceof FormData;
  const response = await fetch(apiPath(path), {
    method: body ? "POST" : "GET",
    headers: body && !form ? { "Content-Type": "application/json" } : {},
    body: form ? body : JSON.stringify(body),
    signal,
  });
  if (response.status === 401 && !path.startsWith("auth/")) {
    location.reload();
  }
  if (!response.ok) {
    if (path.startsWith("auth/")) {
      const reason = authFailure(
        path,
        response.status,
        await response.json().catch(() => null)
      );
      throw new AuthError(reason);
    }
    throw httpError(response.status);
  }
  return response.json();
}
export function message(e: unknown) {
  return e instanceof Error ? e.message : m.failure();
}

function httpError(status: number) {
  const errors: Record<number, () => string> = {
    409: m.duplicate,
    413: m.size,
    415: m.format,
  };
  return new Error((errors[status] ?? m.failure)());
}
export function uploadFile(
  path: string,
  file: File,
  report: (fraction: number) => void
) {
  return new Promise<void>((resolve, reject) => {
    const body = new FormData();
    body.set("file", file);
    const xhr = new XMLHttpRequest();
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        report(event.loaded / event.total);
      }
    };
    xhr.onload = () => {
      if (xhr.status === 401) {
        location.reload();
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(httpError(xhr.status));
      }
    };
    const failed = () => reject(new Error(m.serviceUnavailable()));
    xhr.onerror = failed;
    xhr.onabort = failed;
    xhr.ontimeout = failed;
    xhr.open("POST", apiPath(path));
    xhr.send(body);
  });
}
