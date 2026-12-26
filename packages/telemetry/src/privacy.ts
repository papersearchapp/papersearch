import type { SpanContext } from "@opentelemetry/api";
import { SpanStatusCode } from "@opentelemetry/api";
import type { ReadableSpan } from "@opentelemetry/sdk-trace";

// Exact names only. In particular, never accept a prefix followed by arbitrary
// text. Skip per-line, per-token and pairwise AI helpers on large documents.
const authOperations = new Set([
  "Auth/CompleteReset",
  "Auth/DisableUserMfa",
  "Auth/LoginUserEmailPassword",
  "Auth/LoginUserGoogle",
  "Auth/Logout",
  "Auth/RegenerateUserMfaBackupCodes",
  "Auth/RegisterUserEmailPassword",
  "Auth/RequestReset",
  "Auth/RequireMfaManagement",
  "Auth/SetupUserMfa",
  "Auth/VerifyFactor",
  "Auth/VerifyUserEmailCode",
  "Auth/VerifyUserMfaCode",
  "Identity.loginMethods",
  "Identity.lookupSession",
  "Identity.sendAccountEmail",
  "Identity.session",
  "Password.hash",
  "Password.verify",
]);

const operations = new Set([
  "Api.request",
  "Api.origin",
  "Api.json",
  "Dashboard.request",
  "Dashboard.session",
  ...authOperations,
  "Account.session",
  "Workspace.home",
  "Workspace.create",
  "Workspace.accept",
  "Workspace.access",
  "Workspace.members",
  "Workspace.invite",
  "Workspace.insert",
  "Document.upload",
  "Document.list",
  "Document.delete",
  "Document.retry",
  "Document.detail",
  "Document.read",
  "Document.download",
  "Database.transaction",
  "Storage.get",
  "Storage.put",
  "Storage.remove",
  "Storage.seal",
  "Storage.open",
  "Queue.enqueue",
  "Queue.purge",
  "Queue.reconcile",
  "Worker.recovery",
  "Job.process",
  "Job.processDocument",
  "Job.advance",
  "Job.savePages",
  "Job.saveIndex",
  "Job.history",
  "Job.classify",
  "Job.resolveEmbeddings",
  "Job.retainAnalysis",
  "Job.readPages",
  "Native.parseFile",
  "Native.execute",
  "Native.extract",
  "Native.embed",
  "AI.analyze",
  "AI.matchDocuments",
  "AI.resolveKind",
  "AI.infer",
  "Llama.generate",
]);

export const events = new Set([
  "auth.reset_delivery_failed",
  "auth.rate_limited",
  "auth.login_failed",
  "auth.login_success",
  "auth.mfa_setup",
  "auth.mfa_disable",
  "auth.mfa_regenerate",
  "auth.password_reset",
  "auth.totp_verified",
  "auth.backup_verified",
  "auth.sessions_revoked",
  "Request completed",
  "Request rejected",
  "Request failed",
  "Session lookup failed",
  "Database query failed",
  "Storage request failed",
  "Classification examples unavailable",
  "Job completed",
  "Job failed",
  "Job retry scheduled",
  "Job rejected",
  "Document cleanup unavailable",
  "Recovery unavailable",
  "Queue connection failed",
  "Worker connection failed",
  "Enqueue deferred",
]);

const documents = "/api/spaces/:space/documents";
const routes = new Set([
  "/",
  "/deadlines",
  "/processing",
  "/chat",
  "/api/auth/*",
  "/api/home",
  "/api/invites",
  "/api/spaces",
  "/api/spaces/:space/members",
  documents,
  ...["retry", "delete", "detail", "original", "thumbnail"].map(
    (action) => `${documents}/:doc/${action}`
  ),
]);

const authAttributes = {
  "auth.result": [
    "authenticated",
    "registered",
    "email_verification_required",
    "mfa_required",
    "mfa_setup_required",
    "mfa_verification_required",
    "verified",
    "mfa_disabled",
    "backup_codes_regenerated",
  ],
  "auth.purpose": ["login", "mfa", "recovery", "verification"],
  "auth.session": ["present", "absent", "restricted", "eligible"],
  "auth.factor": ["backup", "totp"],
  "auth.action": ["setup", "disable", "regenerate"],
  "error.type": [
    "SessionLookupFailed",
    "InvalidCredentials",
    "UserNotVerified",
    "MfaDisabled",
    "InvalidMfaCode",
    "MfaFailed",
    "MfaRequired",
    "GoogleLoginDisabled",
    "GoogleLoginFailed",
    "InvalidEmailCode",
    "EmailVerificationFailed",
    "MailRenderFailed",
    "MailDeliveryFailed",
    "SessionAgeError",
    "AuthenticationUnavailable",
    "ExistingFactorRequired",
  ],
};

export function safeAttributes(input: Readonly<Record<string, unknown>>) {
  const attributes: Record<string, string | number> = {};
  const method = input["http.request.method"];
  const route = input["http.route"];
  const status = input["http.response.status_code"];

  if (method === "GET" || method === "POST" || method === "HEAD") {
    attributes["http.request.method"] = method;
  }
  if (typeof route === "string" && routes.has(route)) {
    attributes["http.route"] = route;
  }
  if (
    typeof status === "number" &&
    Number.isInteger(status) &&
    status >= 100 &&
    status <= 599
  ) {
    attributes["http.response.status_code"] = status;
  }

  return attributes;
}

// Trace state can hold arbitrary vendor data. Only retain correlation IDs.
export function correlation({
  traceId,
  spanId,
  traceFlags,
}: SpanContext): SpanContext {
  return { traceId, spanId, traceFlags };
}

// Effect turns rejected values and defects into exception events AND a
// free-form status message. Project onto a new record before buffering.
export function safeSpan(span: ReadableSpan): ReadableSpan | undefined {
  if (!operations.has(span.name)) {
    return;
  }
  const attributes = safeAttributes(span.attributes);
  if (authOperations.has(span.name)) {
    for (const [key, allowed] of Object.entries(authAttributes)) {
      const value = span.attributes[key];

      if (typeof value === "string" && allowed.includes(value)) {
        attributes[key] = value;
      }
    }
  }

  const failed = Number(attributes["http.response.status_code"]) >= 500;
  const context = correlation(span.spanContext());
  return {
    name: span.name,
    kind: span.kind,
    spanContext: () => context,
    parentSpanContext:
      span.parentSpanContext && correlation(span.parentSpanContext),
    startTime: span.startTime,
    endTime: span.endTime,
    duration: span.duration,
    ended: span.ended,
    status: { code: failed ? SpanStatusCode.ERROR : span.status.code },
    attributes,
    events: [],
    links: [],
    resource: span.resource,
    instrumentationScope: span.instrumentationScope,
    droppedAttributesCount: 0,
    droppedEventsCount: 0,
    droppedLinksCount: 0,
  };
}
