import { authFailure } from "@papersearch/contracts";
import { Config, Context, Effect, Layer, Option, Schema } from "effect";
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpClientResponse,
} from "effect/http";
import type { FailureReason } from "../error";
import { ApiFailure } from "../error";

const busy = Schema.Struct({ error: Schema.Literal("busy") });
const unavailable = new ApiFailure({ reason: "serviceUnavailable" });
const invalid = new ApiFailure({ reason: "failure" });

const failureReason = Effect.fn("Dashboard.failure")(function* (
  path: string,
  status: number,
  data: unknown
): Effect.fn.Return<FailureReason> {
  if (path.startsWith("auth/")) {
    return yield* authFailure(path, status, data);
  }
  switch (status) {
    case 401:
      return "expired";
    case 409:
      return Schema.is(busy)(data) ? "documentBusy" : "duplicate";
    case 413:
      return "size";
    case 415:
      return "format";
    default:
      return status >= 500 ? "serviceUnavailable" : "failure";
  }
});

export type Body = Record<string, string> | FormData;

export class DashboardApi extends Context.Service<DashboardApi>()(
  "papersearch/DashboardApi",
  {
    make: Effect.gen(function* () {
      const client = yield* HttpClient.HttpClient;
      const port = yield* Config.Port("DEV_API_PORT").pipe(
        Config.withDefault(43_172)
      );
      const origin = yield* Config.String("INTERNAL_API_URL").pipe(
        Config.withDefault(`http://127.0.0.1:${port}`)
      );

      return Effect.fn("Dashboard.api")(function* <T, E, R>(
        authHandler: (request: Request) => Effect.Effect<Response, E, R>,
        headers: Headers,
        path: string,
        schema: Schema.Decoder<T>,
        body?: Body
      ) {
        const isAuth = path.startsWith("auth/");
        const base = isAuth
          ? yield* Config.String("PUBLIC_URL").pipe(
              Effect.mapError(() => unavailable)
            )
          : origin;
        const url = `${base}/api/${path}`;
        let request = body
          ? HttpClientRequest.post(url)
          : HttpClientRequest.get(url);
        for (const name of ["cookie", "origin", "x-real-ip"]) {
          const value = headers.get(name);
          if (value) {
            request = HttpClientRequest.setHeader(request, name, value);
          }
        }
        if (body instanceof FormData) {
          request = HttpClientRequest.bodyFormData(request, body);
        } else if (body) {
          request = yield* HttpClientRequest.bodyJson(request, body).pipe(
            Effect.mapError(() => invalid)
          );
        }

        const response = isAuth
          ? yield* HttpClientRequest.toWeb(request).pipe(
              Effect.flatMap(authHandler),
              Effect.map((web) => HttpClientResponse.fromWeb(request, web)),
              Effect.mapError(() => unavailable)
            )
          : yield* client.execute(request).pipe(
              Effect.provideService(FetchHttpClient.RequestInit, {
                redirect: "error",
              }),
              // Keep search terms and session headers out of HTTP client spans.
              Effect.provideService(HttpClient.TracerDisabledWhen, () => true),
              Effect.mapError(() => unavailable)
            );
        if (response.status < 200 || response.status >= 300) {
          // Proxies can return HTML. Keep the original status in that case.
          const data = yield* response.json.pipe(
            Effect.orElseSucceed(() => null)
          );
          const reason = yield* failureReason(path, response.status, data);
          return yield* Effect.fail(new ApiFailure({ reason }));
        }

        const data = yield* response.json.pipe(Effect.mapError(() => invalid));
        const value = yield* Schema.decodeUnknownEffect(schema)(data).pipe(
          Effect.mapError(() => invalid)
        );
        const source = Option.getOrUndefined(
          HttpClientResponse.toWeb(response)
        );
        return { value, cookies: source?.headers.getSetCookie() ?? [] };
      });
    }),
  }
) {
  static readonly layer = Layer.effect(this, this.make);
}

export const DashboardApiLive = DashboardApi.layer.pipe(
  Layer.provide(FetchHttpClient.layer)
);
