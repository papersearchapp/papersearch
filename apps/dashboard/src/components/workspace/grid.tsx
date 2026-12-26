import type { ComponentProps } from "react";
import { Collection } from "../../library/collection";

export function WorkspaceGrid({
  state,
  ...props
}: ComponentProps<typeof Collection>) {
  return <Collection {...props} state={{ ...state, list: false }} />;
}
