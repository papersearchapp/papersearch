import type * as React from "react";
import { cn } from "./cn";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "border-control-border bg-field shadow-control focus-visible:border-brand aria-invalid:border-error-border field-sizing-content min-h-16 w-full min-w-0 rounded-[10px] border px-[13px] py-2 text-base font-normal disabled:cursor-not-allowed disabled:opacity-60 md:text-sm",
        className
      )}
      data-slot="textarea"
      {...props}
    />
  );
}

export { Textarea };
