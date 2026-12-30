import { File } from "lucide-react";
import type { RefObject } from "react";
import { useRef, useState } from "react";
import { attachmentLimit, uploadAttachment } from "@/lib/attachment";
import { message, unwrap } from "@/lib/result";
import { m } from "@/paraglide/messages";
import type { Space } from "../sidebar/use-documents";
import type { Token } from "./prompt-parts";

export function useAttachments(
  space: Space,
  input: RefObject<HTMLTextAreaElement | null>,
  insert: (tokens: Token[]) => void
) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  async function attach(files: FileList | null) {
    const selected = Array.from(files ?? []);
    if (!selected.length) {
      return;
    }
    if (space.documents) {
      setError(m["chat.login"]());
      return;
    }

    setUploading(true);
    setError("");

    try {
      for (const file of selected) {
        if (!file.size || file.size > attachmentLimit) {
          setError(m["chat.size"]());
          break;
        }

        const data = new FormData();
        data.set("file", file);
        data.set("spaceId", space.id);

        const id = unwrap(await uploadAttachment({ data }));

        insert([{ id, name: file.name, icon: <File size={15} /> }]);
      }
    } catch (cause) {
      setError(message(cause));
    } finally {
      setUploading(false);
      requestAnimationFrame(() => input.current?.focus());
    }
  }

  return { uploading, error, setError, picker, attach };
}
