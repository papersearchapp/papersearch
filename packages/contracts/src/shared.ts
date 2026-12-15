import type { Paper } from "./index";

export const stages = ["reading", "indexing", "classifying", "saving"] as const;

export const statuses = [
  "uploading",
  "queued",
  "running",
  "ready",
  "partial",
  "failed",
] as const;

export const modes = ["all", "ocr", "metadata", "embeddings"] as const;

export function authFailureReason(path: string, status: number, code: string) {
  if (status === 429) {
    return "tooManyAttempts";
  }

  if (status >= 500) {
    return "serviceUnavailable";
  }

  if (
    path === "auth/sign-up/email" &&
    ["USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", "USER_ALREADY_EXISTS"].includes(
      code
    )
  ) {
    return "accountExists";
  }

  if (path === "auth/sign-in/email" && status === 401) {
    return "invalidLogin";
  }

  if (code === "PASSWORD_TOO_SHORT" || code === "PASSWORD_TOO_LONG") {
    return "passwordLength";
  }

  if (code === "INVALID_EMAIL") {
    return "invalidEmail";
  }

  return "failure";
}

// Completed milestones, not an estimate of remaining time.
export const steps = ["uploading", "queued", ...stages] as const;

export const documentProgress = (doc: Pick<Paper, "status" | "stage">) => {
  const stage =
    doc.status === "running" ? (doc.stage ?? "reading") : doc.status;
  if (stage === "ready" || stage === "failed" || stage === "partial") {
    return null;
  }

  return { stage, completed: steps.indexOf(stage), total: steps.length };
};
