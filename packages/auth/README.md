# Authentication

The dashboard uses shared operations directly. Its raw Better Auth route accepts
Google and Apple callbacks, reset-email redirects and native credential sign-in,
sign-up and logout. Browser actions return public outcomes and forward each
HttpOnly cookie separately. Set PUBLIC_URL to the canonical application origin.

## Operator settings

- `SOCIAL_LOGIN=false` disables all social providers. When unset, each complete
  credential pair enables its provider. Setting it to true requires at least one pair.
- Google uses `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Register
  `PUBLIC_URL/api/auth/callback/google` with Google.
- Apple uses the Services ID as `APPLE_CLIENT_ID` and a signed client secret JWT
  as `APPLE_CLIENT_SECRET`. Rotate the JWT before expiry. Register the HTTPS
  return URL `PUBLIC_URL/api/auth/callback/apple` with Apple.
- EMAIL_VERIFICATION=true requires configured mail and verified addresses.
  REQUIRE_MFA=true requires MFA=true. MFA=false prevents enrollment while
  existing sign-in challenges and existing factor management remain available.
  Restart all instances together after changes. Session checks apply current
  policy to existing sessions.
- All dashboard instances require REDIS_URL and the same AUTH_SECRET. Each
  operation has a separate expiring window. Email-based operations also limit
  normalized accounts. Keys use keyed digests. Redis failure or a two-second
  timeout stops the protected request. Logout remains available during a
  Redis outage.
- AUTH_TRUST_PROXY defaults to false. Without a trusted address, requests
  share an address bucket. Enable only behind a proxy that overwrites
  X-Real-IP with one validated client address and prevents direct access.
  Forwarded chains are ignored. Better Auth retains database limits for HTTP.

## Accounts and recovery

Google and password accounts are never automatically merged, even for matching
verified addresses. Existing linked identities retain their user ID and
account access. No dashboard endpoint links or unlinks providers. A user with
mailbox access can establish a password through the separate recovery process.
Before disabling Google, ensure Google-only users have a usable recovery method.
Reset links use PUBLIC_URL. Password reset revokes sessions and leaves MFA
enabled. Delivery failures produce an operator event without confirming account
existence to the requester.

Better Auth 1.7.30 challenges password paths by default. The compatibility
plugin in src/social-mfa.ts reuses its challenge for Google. Review the hook
contract and run the mocked callback tests before upgrading. For MFA
reauthentication, Better Auth stores the purpose, original session ID and
expected user in its expiring OAuth state. The callback checks the original
session before issuing a new one. Google account selection does not guarantee
a password prompt. The resulting session has the normal ten-minute freshness
window. Redirect parameters only select the next page.

Enrollment and removal revoke all existing sessions before changing the flag.
The plugin then issues a replacement. A subsequent failure can require a new
login. Removal and code regeneration require a current TOTP, plus a password
when the account has one. Backup codes are for login. Better Auth rejects
overwriting a verified TOTP. Optional MFA users can remove and re-enroll.
Required MFA users cannot replace the authenticator in place. Keep backup
codes securely and plan assisted recovery before enforcing MFA. No recovery
bypass is exposed.

## Auditing and tests

The telemetry exporter accepts exact operation and audit event names.
Auth spans and duration metrics use fixed values for workflow results,
session state, MFA action and factor, Google or email purpose, and domain
error type. Password operations record timing and execution status only.
A successful Google initiation means a redirect was issued. A successful
reset request does not confirm that an account exists or mail arrived.
Keep addresses, IDs, headers, URLs, credentials and error messages out of
annotations.

Export is
best effort under the normal telemetry configuration. There is no durable
audit table or per-navigation event. Ordinary exporter failures do not block
authentication. Monitor reset_delivery_failed when troubleshooting delivery.

Run `bun test packages/auth/test packages/ratelimit/test apps/dashboard/test/limit.test.ts`. Set
MFA_TEST_DATABASE_URL to an isolated migrated PostgreSQL database and
REDIS_TEST_URL to an isolated Redis instance for lifecycle and concurrency
coverage. These tests create disposable data. Google responses are mocked.
