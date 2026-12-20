import { OTPInput, OTPInputContext } from "input-otp";
import { Minus } from "lucide-react";
import type { ComponentProps } from "react";
import { useContext } from "react";

export { REGEXP_ONLY_DIGITS } from "input-otp";

export function InputOTP(props: ComponentProps<typeof OTPInput>) {
  return (
    <OTPInput
      containerClassName="flex w-full items-center gap-2 sm:gap-4"
      {...props}
    />
  );
}

export function InputOTPGroup({ children }: ComponentProps<"div">) {
  return (
    <div aria-hidden="true" className="grid flex-1 grid-cols-3 gap-2 sm:gap-3">
      {children}
    </div>
  );
}

export function InputOTPSlot({ index }: { index: number }) {
  const { char, isActive, hasFakeCaret } =
    useContext(OTPInputContext).slots[index];
  return (
    <div
      className="border-line bg-ink/6 data-[active=true]:border-ink data-[active=true]:ring-ink relative grid aspect-[4/5] place-items-center rounded-xl border text-2xl font-medium tabular-nums transition-colors data-[active=true]:ring-1"
      data-active={isActive}
    >
      {char}
      {hasFakeCaret && (
        <span className="bg-ink absolute h-6 w-px motion-safe:animate-pulse" />
      )}
    </div>
  );
}

export function InputOTPSeparator() {
  return <Minus aria-hidden="true" size={20} strokeWidth={3} />;
}
