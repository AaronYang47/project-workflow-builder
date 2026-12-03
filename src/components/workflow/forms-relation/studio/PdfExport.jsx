import { useEffect, useRef, useState } from "react";
import { Download, FileText, X } from "lucide-react";
import { functions } from "./model";
import { useFormsCatalog } from "../catalog-provider";

export default function PdfExport({ current, steps, onClose }) {
  const catalog = useFormsCatalog();
  const { edges } = catalog;
  const dialog = useRef(null);
  const [selection, select] = useState("overview");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  const options = [
    ["overview", "Overview · matrix and linked sections"],
    ["grouped", "All relationships · sections by function"],
    ["current", `Current view · ${current.length} relationships`],
    ...Object.entries(functions).map(([key, meta]) => [key, meta.label]),
  ];
  const list =
    selection === "current"
      ? current
      : functions[selection]
        ? edges.filter((edge) => edge.function === selection)
        : edges;
  async function download() {
    setError("");
    setBusy(true);
    try {
      const { buildRelationshipPdf } = await import("./relationshipPdf");
      const label = options.find(([key]) => key === selection)[1];
      const pdf = buildRelationshipPdf({ mode: selection, list, steps, label, catalog });
      pdf.save(`Falcon-Relationships-${selection}-11x17.pdf`);
    } catch {
      setError("The PDF could not be created. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog ref={dialog} className="pdf-dialog" aria-labelledby="pdf-title" onCancel={onClose}>
      <div className="pdf-heading">
        <span className="pdf-icon">
          <FileText size={23} />
        </span>
        <div>
          <span className="eyebrow">PRINT & SHARE</span>
          <h2 id="pdf-title">Export relationship PDF</h2>
        </div>
        <button className="icon-button" aria-label="Close PDF export" onClick={onClose}>
          <X size={19} />
        </button>
      </div>
      <p>
        Choose the full map, readable detail pages by function, or just the relationships in your
        current view.
      </p>
      <label htmlFor="pdf-view">PDF view</label>
      <select id="pdf-view" value={selection} onChange={(event) => select(event.target.value)}>
        {options.map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
      <div className="pdf-metadata">
        <span>11 × 17 in · landscape</span>
        <span>{list.length} relationships</span>
      </div>
      {error && <p role="alert">{error}</p>}
      <button className="primary-button" onClick={download} disabled={busy || !list.length}>
        <Download size={17} />
        {busy ? "Creating PDF…" : "Download PDF"}
      </button>
    </dialog>
  );
}
