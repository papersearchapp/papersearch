import type { CustomFetch } from "@tanstack/react-start";
import { RequestFailed, unwrap } from "../result";
import { uploadDocument } from "./functions";

// Start handles serialization and response decoding. XHR exposes measured
// progress for the browser-to-dashboard transfer that fetch does not report.
export function uploadTransport(
  report: (fraction: number) => void
): CustomFetch {
  return (url, init) =>
    new Promise<Response>((resolve, reject) => {
      if (!(init?.body instanceof FormData)) {
        reject(new RequestFailed("failure"));
        return;
      }
      const xhr = new XMLHttpRequest();
      xhr.open("POST", String(url));
      for (const [name, value] of new Headers(init.headers)) {
        xhr.setRequestHeader(name, value);
      }
      xhr.responseType = "arraybuffer";
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          report(event.loaded / event.total);
        }
      };
      xhr.onload = () => {
        if (xhr.status === 413) {
          reject(new RequestFailed("size"));
          return;
        }
        const headers = new Headers();
        for (const line of xhr.getAllResponseHeaders().split("\r\n")) {
          const separator = line.indexOf(":");
          if (separator > 0) {
            headers.append(
              line.slice(0, separator),
              line.slice(separator + 1).trim()
            );
          }
        }
        const body = [204, 205, 304].includes(xhr.status) ? null : xhr.response;
        resolve(new Response(body, { status: xhr.status, headers }));
      };
      const failed = () => reject(new RequestFailed("serviceUnavailable"));
      xhr.onerror = failed;
      xhr.onabort = failed;
      xhr.ontimeout = failed;
      const abort = () => xhr.abort();
      init.signal?.throwIfAborted();
      init.signal?.addEventListener("abort", abort, { once: true });
      xhr.onloadend = () => init.signal?.removeEventListener("abort", abort);
      xhr.send(init.body);
    });
}

export async function uploadFile(
  spaceId: string,
  file: File,
  report: (fraction: number) => void
) {
  const data = new FormData();
  data.set("file", file);
  data.set("spaceId", spaceId);
  return await uploadDocument({ data, fetch: uploadTransport(report) }).then(
    unwrap
  );
}
