// The copy to keep: the report as a Markdown file. A quiet hairline button, never the orange primary.
// It says when the download has started, keeps its accessible name in every state, and says so if it could not start.
import { useEffect, useState } from "react";
import { PAGE } from "../content/copy.docs";
import { studyMarkdown } from "../content/study-markdown";
import type { Study } from "../content/study";
import { save } from "../lib/save";

export function Download({ study }: { study: Study }) {
  const [status, setStatus] = useState<"" | "started" | "failed">("");
  useEffect(() => {
    if (!status) return;
    const t = setTimeout(() => setStatus(""), 3500);
    return () => clearTimeout(t);
  }, [status]);
  const keep = () => {
    try {
      save(`rabbithole-${study.slug}.md`, "text/markdown;charset=utf-8", studyMarkdown(study));
      setStatus("started");
    } catch {
      setStatus("failed");
    }
  };
  return (
    <p className="doc-download">
      <button type="button" className="btn-quiet" aria-label={PAGE.download} onClick={keep}>
        <span className="doc-swap">
          <span data-on={status !== "started"}>{PAGE.download}</span>
          <span data-on={status === "started"} aria-hidden="true">{PAGE.started}</span>
        </span>
      </button>
      <span className="doc-small doc-error" role="status">{status === "failed" ? PAGE.failed : <span className="sr">{status === "started" ? PAGE.started : ""}</span>}</span>
    </p>
  );
}
