import type * as React from "react";
import { cn } from "./cn";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "border-control-border bg-field shadow-control focus-visible:border-brand aria-invalid:border-error-border min-h-[43px] w-full min-w-0 rounded-[10px] border px-[13px] py-2 text-base font-normal disabled:cursor-not-allowed disabled:opacity-60 md:text-sm",
        className
      )}
      data-slot="input"
      type={type}
      {...props}
    />
  );
}

export { Input };
