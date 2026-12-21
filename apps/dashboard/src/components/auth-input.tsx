import { Eye, EyeOff } from "lucide-react";
import type { ComponentProps } from "react";
import { useState } from "react";
import { m } from "@/paraglide/messages";

export function AuthInput({ type, ...props }: ComponentProps<"input">) {
  const [visible, toggle] = useState(false);
  const password = type === "password";
  return (
    <div className="relative w-full">
      <input
        {...props}
        className={`bg-ink/6 aria-invalid:border-error-border h-14 w-full rounded-full border border-transparent px-5 text-[16px] ${password ? "pr-14" : ""}`}
        type={password && visible ? "text" : type}
      />
      {password && (
        <button
          aria-label={visible ? m["auth.hide"]() : m["auth.show"]()}
          className="text-sub hover:text-ink absolute inset-y-0 right-1 my-auto grid size-12 place-items-center rounded-full"
          onClick={() => toggle(!visible)}
          type="button"
        >
          {visible ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      )}
    </div>
  );
}
