import { useState } from "react";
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
  uri,
  codes,
}: {
  required: boolean;
  uri: string;
  codes: readonly string[];
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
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
        <MfaForm onBack={() => setStep(2)} />
      ) : (
        <div className="mt-6">
          <MfaActions
            onBack={
              step === 2 ? () => setStep(1) : required ? undefined : "workspace"
            }
          >
            <button
              className="auth-primary mt-0 flex-1"
              onClick={() => setStep(step === 1 ? 2 : 3)}
              type="button"
            >
              {step === 1 ? m["mfa.next"]() : m["mfa.saved"]()}
            </button>
          </MfaActions>
        </div>
      )}
    </>
  );
}
