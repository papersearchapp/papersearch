import { Slot } from "@radix-ui/react-slot";
import type { VariantProps } from "class-variance-authority";
import { cva } from "class-variance-authority";
import type { ComponentProps } from "react";

const variants = cva("button", {
  variants: {
    variant: {
      default: "primary",
      ghost: "ghost",
      outline: "outline",
      accent: "accent",
    },
    size: { default: "normal", icon: "icon", compact: "compact" },
  },
  defaultVariants: { variant: "ghost", size: "default" },
});
export function Button({
  asChild = false,
  size,
  variant,
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> &
  VariantProps<typeof variants> & { asChild?: boolean }) {
  const Element = asChild ? Slot : "button";
  return (
    <Element
      className={variants({ variant, size, className })}
      type={asChild ? undefined : type}
      {...props}
    />
  );
}
export function Input({ className = "", ...props }: ComponentProps<"input">) {
  return <input className={`input ${className}`} {...props} />;
}

export * from "./select";
