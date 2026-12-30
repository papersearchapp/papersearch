import { useNavigate } from "@tanstack/react-router";
import type { ReactNode, RefObject } from "react";
import { createContext, useContext, useRef } from "react";
import type { MfaSetup } from "@/lib/auth/mfa/setup";
import { manageMfa } from "@/lib/auth/mfa/setup";
import { unwrap } from "@/lib/result";

type Enrollment = Extract<MfaSetup, { status: "mfa_verification_required" }>;
interface Pending {
  email: string;
  enrollment: Enrollment;
}
const Context = createContext<RefObject<Pending | null> | null>(null);

// Keep the handoff within the mounted auth layout, outside browser history and router caches.
export function EnrollmentProvider({ children }: { children: ReactNode }) {
  const pending = useRef<Pending | null>(null);
  return <Context.Provider value={pending}>{children}</Context.Provider>;
}

export function usePendingEnrollment() {
  const pending = useContext(Context);
  if (!pending) {
    throw new Error("Missing enrollment provider");
  }
  return pending;
}

export function useStartEnrollment() {
  const pending = usePendingEnrollment();
  const navigate = useNavigate();
  return async ({ email, password }: { email: string; password: string }) => {
    const enrollment = await manageMfa({
      data: { action: "setup", password },
    }).then(unwrap);
    if (enrollment?.status === "mfa_verification_required") {
      pending.current = { email: email.trim().toLowerCase(), enrollment };
    }
    await navigate({ to: "/auth/mfa/setup", replace: true });
  };
}
