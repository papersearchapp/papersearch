import { createContext, useContext } from "react";
import type { DocumentEntry, Space } from "./sidebar/documents-list";

interface WorkspaceState {
  accountId: string;
  onPreview?: (entry: DocumentEntry) => void;
  previewEntries?: DocumentEntry[];
  space: Space;
}

export const Workspace = createContext<WorkspaceState | null>(null);

export function useWorkspace() {
  const workspace = useContext(Workspace);

  if (!workspace) {
    throw new Error("Missing workspace");
  }

  return workspace;
}
