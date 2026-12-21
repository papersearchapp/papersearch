import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { m } from "@/paraglide/messages";

export function BackupCodes({
  codes,
  regenerated = false,
}: {
  codes: readonly string[];
  regenerated?: boolean;
}) {
  const [copy, setCopy] = useState<"copy" | "copied" | "copyFailed">("copy");
  return (
    <>
      <p className="text-sub leading-relaxed">
        {regenerated ? m["mfa.save"]() : m["mfa.explanation"]()}
      </p>
      <div className="bg-ink/5 my-4 grid grid-cols-2 gap-y-2 rounded-xl px-2 py-4 font-mono text-sm select-all">
        {codes.map((code) => (
          <code key={code}>{code}</code>
        ))}
      </div>
      <button
        className="hover:text-ink text-sub inline-flex items-center gap-2 rounded-md py-2"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(codes.join("\n"));
            setCopy("copied");
          } catch {
            setCopy("copyFailed");
          }
        }}
        type="button"
      >
        {copy === "copied" ? (
          <Check aria-hidden="true" />
        ) : (
          <Copy aria-hidden="true" />
        )}
        <span aria-live="polite">{m[`mfa.${copy}`]()}</span>
      </button>
    </>
  );
}
