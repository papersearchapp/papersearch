import { InvalidCredentials, UserNotVerified } from "./error";

export function identityFailure(
  user: { emailVerified: boolean } | null,
  policy: { requireEmailVerification: boolean }
) {
  if (!user) {
    return new InvalidCredentials();
  }

  if (policy.requireEmailVerification && !user.emailVerified) {
    return new UserNotVerified();
  }

  return null;
}

export function requiresEnrollment(
  user: { twoFactorEnabled?: boolean | null },
  policy: "required" | "disabled" | "optional"
) {
  return policy === "required" && !user.twoFactorEnabled;
}
