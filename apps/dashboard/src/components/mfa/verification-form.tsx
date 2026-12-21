import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
  REGEXP_ONLY_DIGITS,
} from "@papersearch/ui";
import { useState } from "react";
import { AuthInput } from "@/components/auth-input";
import { verifyMfa } from "@/lib/auth/mfa/verify";
import { m } from "@/paraglide/messages";
import { MfaActions } from "./actions";

export function MfaForm({
  login = false,
  resume = false,
  back,
}: {
  login?: boolean;
  resume?: boolean;
  back?: 2;
}) {
  const [code, setCode] = useState("");
  const [backup, setBackup] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      className="grid justify-items-center gap-5"
      onSubmit={async (event) => {
        event.preventDefault();
        if (pending) {
          return;
        }
        setPending(true);
        setError("");
        try {
          const outcome = await verifyMfa({
            data: { code: code.trim(), method: backup ? "backup" : "totp" },
          });
          if (outcome.status === "authenticated") {
            location.replace(resume ? "/auth/mfa/setup" : "/");
            return;
          }
          setError(
            outcome.status === "failed"
              ? m[outcome.reason]()
              : m["mfa.reauthenticate"]()
          );
          setCode("");
        } catch {
          setError(m["errors.failure"]());
        }
        setPending(false);
      }}
    >
      {backup ? (
        <div className="grid w-full gap-2 text-left">
          <label className="pl-4 font-normal" htmlFor="backup">
            {m["mfa.backup"]()}
          </label>
          <AuthInput
            aria-invalid={Boolean(error)}
            autoComplete="one-time-code"
            id="backup"
            maxLength={64}
            onChange={(event) => {
              setCode(event.target.value);
              setError("");
            }}
            placeholder={m["mfa.backup"]()}
            type="text"
            value={code}
          />
        </div>
      ) : (
        <>
          <label className="text-sub" htmlFor="otp">
            {login ? m["mfa.enter"]() : m["mfa.verifyHint"]()}
          </label>
          <InputOTP
            aria-invalid={Boolean(error)}
            autoComplete="one-time-code"
            id="otp"
            inputMode="numeric"
            maxLength={6}
            onChange={(value) => {
              setCode(value);
              setError("");
            }}
            pasteTransformer={(text) => text.replace(/[\s-]/gu, "")}
            pattern={REGEXP_ONLY_DIGITS}
            value={code}
          >
            <InputOTPGroup>
              <InputOTPSlot index={0} />
              <InputOTPSlot index={1} />
              <InputOTPSlot index={2} />
            </InputOTPGroup>
            <InputOTPSeparator />
            <InputOTPGroup>
              <InputOTPSlot index={3} />
              <InputOTPSlot index={4} />
              <InputOTPSlot index={5} />
            </InputOTPGroup>
          </InputOTP>
        </>
      )}
      {error && (
        <p className="text-error-text" role="alert">
          {error}
        </p>
      )}
      <MfaActions back={back} disabled={pending}>
        <button
          className="auth-primary mt-0 flex-1 disabled:opacity-40"
          disabled={pending || (backup ? !code.trim() : code.length !== 6)}
          type="submit"
        >
          {m["mfa.verify"]()}
        </button>
      </MfaActions>
      {login && (
        <button
          disabled={pending}
          onClick={() => {
            setBackup(!backup);
            setCode("");
            setError("");
          }}
          type="button"
        >
          {backup ? m["mfa.enter"]() : m["mfa.useBackup"]()}
        </button>
      )}
    </form>
  );
}
