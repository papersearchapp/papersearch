import type { ComponentProps } from "react";
import { Collection } from "../../library/collection";

export function WorkspaceList({
  state,
  ...props
}: ComponentProps<typeof Collection>) {
  return <Collection {...props} state={{ ...state, list: true }} />;
}
