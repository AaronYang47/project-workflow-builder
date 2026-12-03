import { lazy, Suspense, useState } from "react";
import { useFormsCatalog } from "../catalog-provider";
import {
  ArrowDown,
  ArrowDownToLine,
  CircleAlert,
  FileText,
  GitFork,
  Layers2,
  Link2,
  TriangleAlert,
} from "lucide-react";
import { endpoint, functions, kinds } from "./model";
const SpaceView = lazy(() => import("./SpaceView"));
import { SourceEvidence } from "./evidence";

export function TypeLabel({ edge }) {
  const meta = kinds[edge.kind];
  return (
    <span className="type-label" style={{ "--kind": meta.color }}>
      <span />
      {edge.review?.status || meta.short}
    </span>
  );
}

function EndPoint({ point, text, onOpen, steps }) {
  const { forms } = useFormsCatalog();
  return (
    <div className="evidence-endpoint">
      <div className="endpoint-title">
        <FileText size={15} />
        <strong>{point.code}</strong>
        <small>{steps[point.code] || forms[point.code].step}</small>
      </div>
      <button className="endpoint-reference" onClick={onOpen}>
        {point.label}
      </button>
      {text && <div className="endpoint-quote">{text}</div>}
      <SourceEvidence key={point.port} port={point.port} code={point.code} />
    </div>
  );
}

function DraftEditor({ edge, side, setSide, drafts, saveModule, exportDraft, canEdit }) {
  const { forms } = useFormsCatalog();
  const p = endpoint(edge, side);
  const existing = drafts.modules[p.port];
  const [draft, setDraft] = useState({
    en: existing?.en || "",
    fr: existing?.fr || "",
    reason: existing?.reason || "",
  });
  const [saved, setSaved] = useState(false);
  const change = (key, value) => {
    setSaved(false);
    setDraft({ ...draft, [key]: value });
  };
  return (
    <form
      className="draft-editor"
      onSubmit={(event) => {
        event.preventDefault();
        if (!canEdit) return;
        saveModule(p, draft);
        setSaved(true);
      }}
    >
      <label className="input-label">
        Section
        <select value={side} onChange={(e) => setSide(e.target.value)}>
          <option value="source">
            {edge.source} · {edge.fromLabel}
          </option>
          <option value="target">
            {edge.target} · {edge.toLabel}
          </option>
        </select>
      </label>
      <p className="subtle">
        Draft replacement text for this section. Use the reviewed file for its full current wording.
      </p>
      <label className="input-label">
        English
        <textarea
          aria-label="English"
          value={draft.en}
          onChange={(e) => change("en", e.target.value)}
          rows={3}
        />
      </label>
      <label className="input-label">
        Français
        <textarea
          aria-label="Français"
          value={draft.fr}
          onChange={(e) => change("fr", e.target.value)}
          rows={3}
          lang="fr"
        />
      </label>
      <label className="input-label">
        Reason for change
        <input required value={draft.reason} onChange={(e) => change("reason", e.target.value)} />
      </label>
      <div className="draft-actions">
        <button
          className="primary-button"
          disabled={!canEdit || (!draft.en.trim() && !draft.fr.trim()) || !draft.reason.trim()}
        >
          Save draft
        </button>
        <button className="quiet-button" type="button" onClick={exportDraft}>
          <ArrowDownToLine size={16} /> Export drafts
        </button>
      </div>
      <p className="subtle" aria-live="polite">
        {saved ? "Draft saved to this project." : forms[p.code].file}
      </p>
    </form>
  );
}

export default function Inspector({
  edge,
  drafts,
  tab,
  setTab,
  saveModule,
  exportDraft,
  onLocate,
  canEdit,
}) {
  const [side, setSide] = useState("source");
  const [showSpace, setShowSpace] = useState(false);
  const openEditor = (side) => {
    setSide(side);
    setTab("draft");
  };
  if (!edge)
    return (
      <aside className="inspector">
        <div className="empty-inspector">Select a connection to compare both sections.</div>
      </aside>
    );
  return (
    <aside className="inspector" aria-label="Relationship details">
      <div className="inspector-heading">
        {!onLocate && (
          <span className="eyebrow">
            <Link2 size={13} /> Relationship details
          </span>
        )}
        <h2>{edge.review?.title || `${edge.source} & ${edge.target}`}</h2>
        <div className="inspector-chips">
          <TypeLabel edge={edge} />
          <span className="function-chip" style={{ "--function": functions[edge.function].color }}>
            <i />
            {functions[edge.function].label}
          </span>
        </div>
        <p className="basis-label">
          {edge.id} · {edge.basis}
        </p>
        {onLocate && (
          <button className="quiet-button inspector-locate" onClick={onLocate}>
            <GitFork size={16} /> View on graph
          </button>
        )}
      </div>
      <div className="inspector-tabs" aria-label="Inspector views">
        {[
          ["evidence", "Evidence"],
          ["draft", "Section drafts"],
          ["history", "History"],
        ].map(([value, label]) => (
          <button key={value} aria-pressed={tab === value} onClick={() => setTab(value)}>
            {label}
          </button>
        ))}
      </div>
      {tab === "evidence" && (
        <>
          <div className="evidence-card card">
            <EndPoint
              point={endpoint(edge, "source")}
              text={edge.review?.left}
              steps={drafts.steps}
              onOpen={() => openEditor("source")}
            />
            <div className="evidence-separator" aria-hidden="true">
              {edge.kind === "conflict" ? (
                <TriangleAlert size={15} />
              ) : ["shared", "review"].includes(edge.kind) ? (
                <Link2 size={15} />
              ) : (
                <ArrowDown size={15} />
              )}
            </div>
            <EndPoint
              point={endpoint(edge, "target")}
              text={edge.review?.right}
              steps={drafts.steps}
              onOpen={() => openEditor("target")}
            />
          </div>
          <div className="case-notes">
            <h3>
              {edge.review ? (
                <>
                  <CircleAlert size={16} /> Decision needed
                </>
              ) : (
                <>
                  <Layers2 size={16} /> How they connect
                </>
              )}
            </h3>
            <p>{edge.review?.action || edge.description}</p>
            {edge.review && <small>{edge.review.owner}</small>}
            {(edge.notePages || edge.review?.notePages) && (
              <small>
                New Notes PDF · page {(edge.notePages || edge.review.notePages).join(", ")}
              </small>
            )}
          </div>
          <button
            className="quiet-button space-toggle"
            aria-expanded={showSpace}
            onClick={() => setShowSpace(!showSpace)}
          >
            {showSpace ? "Hide 3D preview" : "Show 3D preview"}
          </button>
          {showSpace && (
            <Suspense fallback={<p className="subtle">Loading 3D preview…</p>}>
              <SpaceView edge={edge} />
            </Suspense>
          )}
        </>
      )}
      {tab === "draft" && (
        <DraftEditor
          key={`${edge.id}-${side}`}
          edge={edge}
          side={side}
          setSide={setSide}
          drafts={drafts}
          canEdit={canEdit}
          saveModule={saveModule}
          exportDraft={exportDraft}
        />
      )}
      {tab === "history" && (
        <div className="history">
          <h3>Workspace changes</h3>
          {drafts.history.length === 0 ? (
            <p className="subtle">Saved step changes and section drafts will appear here.</p>
          ) : (
            <ul>
              {drafts.history.map((record) => (
                <li key={record.id}>
                  <strong>{record.label}</strong>
                  <small>{new Date(record.at).toLocaleString()}</small>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </aside>
  );
}
