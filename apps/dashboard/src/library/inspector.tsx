import type { Paper } from "@papersearch/contracts";
import { modes } from "@papersearch/contracts/shared";
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@papersearch/ui";
import { useQuery } from "@tanstack/react-query";
import { Download, RefreshCw } from "lucide-react";
import { useState } from "react";
import { message } from "../lib/result";
import { m } from "../paraglide/messages";
import { documentAsset } from "../paths";
import { documentDetails, useDocumentAction } from "./queries";
import { DocumentStatus, pending } from "./status";

export function Inspector({
  rows,
  select,
  paper,
  spaceId,
}: {
  rows: readonly Paper[];
  select: (id: string) => void;
  paper: Paper;
  spaceId: string;
}) {
  const url = `spaces/${spaceId}/documents/${paper.id}`;
  const { data, error } = useQuery(documentDetails(spaceId, paper));
  const retry = useDocumentAction(spaceId, paper.id);
  const text = data?.pages ?? [];
  const [mode, choose] = useState<(typeof modes)[number]>("all");
  const related = rows.filter((r) =>
    data?.result?.neighbors?.some((n) => n.id === r.id)
  );

  const reason = paper.reason;

  return (
    <section>
      {paper.preview && (
        <Dialog>
          <DialogTrigger
            className="bg-bg [&_img]:shadow-control block w-full cursor-default rounded-xl p-3 [&_img]:mx-auto [&_img]:max-h-[150px]"
            type="button"
          >
            <img
              alt={m["document.preview"]()}
              src={documentAsset(url, "thumbnail")}
            />
          </DialogTrigger>
          <DialogContent
            aria-describedby={undefined}
            className="sm:max-w-2xl"
            closeLabel={m["common.close"]()}
          >
            <DialogTitle className="pr-8 wrap-anywhere">
              {paper.name}
            </DialogTitle>
            <img
              alt={paper.name}
              className="mt-2 w-full"
              src={documentAsset(url, "thumbnail")}
            />
          </DialogContent>
        </Dialog>
      )}
      {paper.status === "failed" && (
        <p role="status">
          {reason === "limits"
            ? m["processing.limits"]()
            : reason === "encrypted" || reason === "locked_or_corrupt"
              ? m["processing.locked"]()
              : m["processing.unreadable"]()}
        </p>
      )}
      {data?.result?.generated?.values.summary && (
        <p>{data.result.generated.values.summary}</p>
      )}
      <DocumentStatus inspector paper={paper} />
      <p>
        {[paper.kind, paper.issuer, ...paper.tags].filter(Boolean).join(" · ")}
      </p>
      {!!paper.dates.length && (
        <p>
          {m["navigation.deadlines"]()} · {paper.dates.join(", ")}
        </p>
      )}
      <Button
        nativeButton={false}
        render={
          <a download={paper.name} href={documentAsset(url, "original")}>
            <Download />
            {m["document.download"]()}
          </a>
        }
        variant="outline"
      />
      {!pending(paper) && (
        <Select
          items={modes.map((value) => ({
            value,
            label:
              value === "all"
                ? m["document.reprocess"]()
                : m[`document.${value}`](),
          }))}
          onValueChange={(value) =>
            choose(modes.find((item) => item === value) ?? "all")
          }
          value={mode}
        >
          <SelectTrigger
            aria-label={m["document.reprocess"]()}
            className="border-control-border bg-field w-full rounded-lg border p-[7px]"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {modes.map((value) => (
              <SelectItem key={value} value={value}>
                {value === "all"
                  ? m["document.reprocess"]()
                  : m[`document.${value}`]()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {!pending(paper) && (
        <Button disabled={retry.isPending} onClick={() => retry.mutate(mode)}>
          <RefreshCw />
          {m["document.retry"]()}
        </Button>
      )}
      {(retry.error || error) && (
        <p role="alert">{message(retry.error ?? error)}</p>
      )}
      {related.length > 0 && <h3>{m["document.related"]()}</h3>}
      {related.map((row) => (
        <Button key={row.id} onClick={() => select(row.id)}>
          <span className="block truncate">{row.name}</span>
        </Button>
      ))}
      {data?.result?.fields.length ? (
        <details>
          <summary>{m["document.evidence"]()}</summary>
          {data.result.fields.slice(0, 40).map((f) => (
            <p key={`${f.type}-${f.source.page}-${f.source.offset}`}>
              <small>
                {m["document.page"]()} {f.source.page}
              </small>
              {f.source.line}
            </p>
          ))}
        </details>
      ) : null}
      {text.length > 0 && <h3>{m["document.text"]()}</h3>}
      {text.map((p) => (
        <article key={p.number}>
          <small>
            {m["document.page"]()} {p.number}
          </small>
          <pre>{p.normalized}</pre>
        </article>
      ))}
    </section>
  );
}
