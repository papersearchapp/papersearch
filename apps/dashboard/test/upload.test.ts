import { expect, test } from "bun:test";
import { uploadInput } from "../src/lib/documents/inputs";
import { uploadTransport } from "../src/lib/documents/upload";

test("the upload validator requires a workspace and an actual file", () => {
  const form = new FormData();
  form.set("file", "not a file");
  expect(uploadInput.safeParse(form).success).toBe(false);
  form.set("spaceId", crypto.randomUUID());
  expect(uploadInput.safeParse(form).success).toBe(false);
  form.set("file", new File(["test"], "test.txt"));
  expect(uploadInput.safeParse(form).success).toBe(true);
});

test("upload transport preserves Start headers, response bytes and measured progress", async () => {
  const original = Object.getOwnPropertyDescriptor(
    globalThis,
    "XMLHttpRequest"
  );
  const body = new FormData();
  class Upload {
    readonly upload = { onprogress: (_event: ProgressEvent) => undefined };
    readonly status = 200;
    readonly response = new Uint8Array([0, 255, 1]).buffer;
    responseType = "";
    onload?: () => void;
    method = "";
    url = "";
    readonly headers = new Headers();
    readonly responseHeaders =
      "content-type: application/json\r\nx-test: value:1\r\n";

    open(method: string, url: string) {
      this.method = method;
      this.url = url;
    }
    setRequestHeader(name: string, value: string) {
      this.headers.append(name, value);
    }
    getAllResponseHeaders() {
      return this.responseHeaders;
    }
    send(data: unknown) {
      expect(this.method).toBe("POST");
      expect(this.url).toBe("/_serverFn/test");
      expect(this.headers.get("x-tsr-serverfn")).toBe("true");
      expect(data).toBe(body);
      expect(this.responseType).toBe("arraybuffer");
      this.upload.onprogress({
        lengthComputable: true,
        loaded: 1,
        total: 2,
      } as ProgressEvent);
      this.onload?.();
    }
  }

  Object.defineProperty(globalThis, "XMLHttpRequest", {
    configurable: true,
    value: Upload,
  });
  try {
    const progress: number[] = [];
    const send = uploadTransport((fraction) => progress.push(fraction));
    const response = await send("/_serverFn/test", {
      body,
      headers: { "x-tsr-serverFn": "true" },
    });
    expect(progress).toEqual([0.5]);
    expect(response.headers.get("x-test")).toBe("value:1");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(
      new Uint8Array([0, 255, 1])
    );
  } finally {
    if (original) {
      Object.defineProperty(globalThis, "XMLHttpRequest", original);
    } else {
      Reflect.deleteProperty(globalThis, "XMLHttpRequest");
    }
  }
});
