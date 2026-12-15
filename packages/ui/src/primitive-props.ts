import type { ComponentProps, ElementType } from "react";

export type PrimitiveProps<T extends ElementType> = Omit<
  ComponentProps<T>,
  "className"
> & { className?: string };
