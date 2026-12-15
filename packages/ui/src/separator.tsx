"use client";

import { Separator as SeparatorPrimitive } from "@base-ui/react/separator";
import { cn } from "./cn";
import type { PrimitiveProps } from "./primitive-props";

function Separator({
  className,
  orientation = "horizontal",
  decorative = true,
  ...props
}: PrimitiveProps<typeof SeparatorPrimitive> & { decorative?: boolean }) {
  return (
    <SeparatorPrimitive
      aria-hidden={decorative}
      className={cn(
        "bg-line shrink-0 data-[orientation=horizontal]:h-px data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-px",
        className
      )}
      data-slot="separator"
      orientation={orientation}
      {...props}
    />
  );
}

export { Separator, Separator as Divider };
