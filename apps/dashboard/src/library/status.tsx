import type { Paper } from "@papersearch/contracts";
import { documentProgress } from "@papersearch/contracts/shared";
import { m } from "../paraglide/messages";
import { getLocale } from "../paraglide/runtime";

export function pending(d: Paper) {
  return ["uploading", "queued", "running"].includes(d.status);
}

export function DocumentStatus({
  paper,
  inspector = false,
}: {
  paper: Paper;
  inspector?: boolean;
}) {
  const progress = documentProgress(paper);
  if (progress) {
    const label = m[`processing.${progress.stage}`]();
    return (
      <small className="text-sub block">
        {label}
        <progress
          aria-label={paper.name}
          aria-valuetext={label}
          max={progress.total}
          value={progress.completed}
        />
      </small>
    );
  }

  if (inspector) {
    return (
      <small>
        {m[`processing.${paper.status}`]()} ·{" "}
        {paper.mime.split("/")[1].toUpperCase()}
      </small>
    );
  }

  return (
    <small>
      {paper.status === "ready"
        ? new Date(paper.created).toLocaleDateString(getLocale(), {
            dateStyle: "medium",
          })
        : m[`processing.${paper.status}`]()}
    </small>
  );
}
