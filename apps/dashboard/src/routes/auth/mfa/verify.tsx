import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
  REGEXP_ONLY_DIGITS,
} from "@papersearch/ui";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/mfa/verify")({ component: Verify });
function Verify() {
  const [code, setCode] = useState("");
  const [submitted, setSubmitted] = useState(false);
  return (
    <>
      <h1 className="auth-title">{m["mfa.title"]()}</h1>
      <form
        className="grid gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
        }}
      >
        <label className="text-sub" htmlFor="otp">
          {m["mfa.enter"]()}
        </label>
        <InputOTP
          autoComplete="one-time-code"
          id="otp"
          inputMode="numeric"
          maxLength={6}
          onChange={(value) => {
            setCode(value);
            setSubmitted(false);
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
        <button
          className="bg-ink text-surface mt-2 h-14 rounded-full text-[16px] font-medium transition-opacity enabled:hover:opacity-85 disabled:opacity-40"
          disabled={code.length !== 6}
          type="submit"
        >
          {m["mfa.verify"]()}
        </button>
        {submitted && (
          <p className="text-sub" role="status">
            {m["mfa.demo"]()}
          </p>
        )}
      </form>
      <Link
        className="text-sub hover:text-ink mt-3 inline-flex items-center gap-2"
        to="/auth/mfa/setup"
      >
        <ArrowLeft size={16} />
        {m["mfa.back"]()}
      </Link>
    </>
  );
}
