import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { m } from "@/paraglide/messages";

const backStyle =
  "border-line hover:bg-ink/5 grid size-14 shrink-0 place-items-center rounded-2xl border";
export function MfaActions({
  children,
  onBack,
  disabled = false,
}: {
  children: ReactNode;
  onBack?: (() => void) | "workspace";
  disabled?: boolean;
}) {
  return (
    <div className="flex w-full items-center gap-3">
      {onBack === "workspace" ? (
        <Link aria-label={m["mfa.goBack"]()} className={backStyle} to="/">
          <ChevronLeft aria-hidden="true" />
        </Link>
      ) : (
        typeof onBack === "function" && (
          <button
            aria-label={m["mfa.goBack"]()}
            className={backStyle}
            disabled={disabled}
            onClick={onBack}
            type="button"
          >
            <ChevronLeft aria-hidden="true" />
          </button>
        )
      )}
      {children}
    </div>
  );
}
