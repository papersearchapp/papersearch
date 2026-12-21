import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { m } from "@/paraglide/messages";

const backStyle =
  "border-line hover:bg-ink/5 grid size-14 shrink-0 place-items-center rounded-2xl border";
export function MfaActions({
  children,
  back,
  disabled = false,
}: {
  children: ReactNode;
  back?: 1 | 2 | "workspace";
  disabled?: boolean;
}) {
  return (
    <div className="flex w-full items-center gap-3">
      {back === "workspace" ? (
        <Link aria-label={m["mfa.goBack"]()} className={backStyle} to="/">
          <ChevronLeft aria-hidden="true" />
        </Link>
      ) : (
        back && (
          <Link
            aria-label={m["mfa.goBack"]()}
            className={backStyle}
            disabled={disabled}
            search={{ step: back }}
            to="/auth/mfa/setup"
          >
            <ChevronLeft aria-hidden="true" />
          </Link>
        )
      )}
      {children}
    </div>
  );
}
