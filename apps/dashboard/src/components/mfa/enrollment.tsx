import { Link } from "@tanstack/react-router";
import { m } from "@/paraglide/messages";
import { MfaActions } from "./actions";
import { BackupCodes } from "./backup-codes";
import { ScanCode } from "./scan-code";
import { MfaForm } from "./verification-form";

function focusTitle(title: HTMLHeadingElement | null) {
  title?.focus();
}

export function MfaEnrollment({
  required,
  step,
  uri,
  codes,
}: {
  required: boolean;
  step: 1 | 2 | 3;
  uri: string;
  codes: readonly string[];
}) {
  const titles = [
    m["mfa.scanTitle"](),
    m["mfa.saveTitle"](),
    m["mfa.verifyTitle"](),
  ];
  return (
    <>
      <p className="text-sub mb-3 text-sm">{m["mfa.step"]({ step })}</p>
      <h1
        className="auth-title focus:outline-none"
        key={step}
        ref={focusTitle}
        tabIndex={-1}
      >
        {titles[step - 1]}
      </h1>
      {step === 1 && <ScanCode uri={uri} />}
      {step === 2 && <BackupCodes codes={codes} />}
      {step === 3 ? (
        <MfaForm back={2} />
      ) : (
        <div className="mt-6">
          <MfaActions
            back={step === 2 ? 1 : required ? undefined : "workspace"}
          >
            <Link
              className="auth-primary mt-0 flex-1"
              search={{ step: step === 1 ? 2 : 3 }}
              to="/auth/mfa/setup"
            >
              {step === 1 ? m["mfa.next"]() : m["mfa.saved"]()}
            </Link>
          </MfaActions>
        </div>
      )}
    </>
  );
}
