import type { Paper } from "@papersearch/contracts";
import type { Dispatch, RefObject, SetStateAction } from "react";
import { createContext } from "react";

export interface LibraryState {
  alert: (message: string) => void;
  bookmarks: string[];
  busy: boolean;
  input: RefObject<HTMLInputElement | null>;
  list: boolean;
  old: boolean;
  previewFiles: (files: FileList | null) => void;
  query: string;
  rows: readonly Paper[];
  save: (ids: string[]) => void;
  select: Dispatch<SetStateAction<string>>;
  selected: string;
  spaceId: string;
  spaceName: string;
  uploads: { id: string; file: File }[];
}

export const LibraryContext = createContext<LibraryState | null>(null);
