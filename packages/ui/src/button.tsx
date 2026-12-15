import { Button as BaseButton } from "@base-ui/react/button";
import type { VariantProps } from "class-variance-authority";
import { cva } from "class-variance-authority";
import { cn } from "./cn";
import type { PrimitiveProps } from "./primitive-props";

const variants = cva(
  "aria-pressed:bg-hover flex items-center justify-center gap-[9px] rounded-[10px] font-[510] active:scale-[0.97] motion-safe:transition",
  {
    variants: {
      variant: {
        default: "bg-ink text-surface hover:brightness-110",
        ghost: "hover:bg-hover",
        outline: "border-line bg-surface shadow-control hover:bg-hover border",
        destructive: "bg-[#b42331] text-white hover:bg-[#991b27]",
        accent: "bg-[#ca4016] text-white shadow-sm hover:brightness-110",
      },
      size: {
        default: "min-h-9 px-3",
        icon: "size-8 shrink-0",
        compact: "text-sub min-h-[30px] px-[7px] text-[13px]",
      },
    },
    defaultVariants: { variant: "ghost", size: "default" },
  }
);

export function Button({
  size,
  variant,
  className,
  type = "button",
  ...props
}: PrimitiveProps<typeof BaseButton> & VariantProps<typeof variants>) {
  return (
    <BaseButton
      className={cn(variants({ variant, size }), className)}
      type={type}
      {...props}
    />
  );
}
