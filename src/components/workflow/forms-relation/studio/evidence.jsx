import { Fragment } from "react";
import { FileText } from "lucide-react";
import { useFormsCatalog } from "../catalog-provider";

export function SourceEvidence({ port, code }) {
  const { forms, ports } = useFormsCatalog();
  const evidence = ports[port];
  if (!evidence) return null;
  const { label, records, reviewedPdfPages, highlights = [], anchorStatus } = evidence;
  const { file, sourceHash, pending } = forms[code];
  const status = file.split("/").at(-1).startsWith("[Updated]")
    ? "Updated form"
    : pending
      ? "Pending form"
      : "Current form";
  return (
    <details className="source-evidence">
      <summary>
        <FileText size={14} />{" "}
        <span>
          Source text · {records.length} {records.length === 1 ? "location" : "locations"}
        </span>
      </summary>
      <div className="source-evidence-content">
        <div className="source-filename">{file}</div>
        <small title={sourceHash}>
          {status} · {sourceHash.slice(0, 12)}
        </small>
        {reviewedPdfPages && (
          <div className="source-pages">
            Reviewed PDF {reviewedPdfPages.length === 1 ? "page" : "pages"}{" "}
            {reviewedPdfPages.join(", ")}
          </div>
        )}
        {anchorStatus === "unverified" && (
          <p role="status">The exact source location requires review in this release.</p>
        )}
        {anchorStatus === "partial" && (
          <p role="status">
            Only the located excerpts are shown. Additional source locations require review.
          </p>
        )}
        <ol aria-label={`${code} · ${label} source locations`}>
          {records.map((record) => (
            <li key={record.address}>
              <span>{record.address}</span>
              {record.cells.map((cell, i) => (
                <blockquote key={i}>
                  {cell.split("\n").map((line, j) => (
                    <Fragment key={j}>
                      {j > 0 && "\n"}
                      {highlights.includes(line) ? <mark>{line}</mark> : line}
                    </Fragment>
                  ))}
                </blockquote>
              ))}
            </li>
          ))}
        </ol>
      </div>
    </details>
  );
}
