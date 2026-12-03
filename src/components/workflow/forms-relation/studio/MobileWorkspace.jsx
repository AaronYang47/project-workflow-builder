import { useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, ChevronRight, GitFork, List, ListFilter, X } from "lucide-react";
import { TypeLabel } from "./Inspector";
import { functions, kinds } from "./model";

export function MobileSheet({ id, title, onClose, children }) {
  const dialog = useRef(null);

  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  return (
    <dialog
      className="mobile-sheet"
      id={id}
      aria-labelledby={`${id}-title`}
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="sheet-content">
        <header className="sheet-header">
          <h2 id={`${id}-title`}>{title}</h2>
          <button
            className="icon-button"
            aria-label={`Close ${title.toLowerCase()}`}
            onClick={onClose}
          >
            <X size={21} />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </dialog>
  );
}

export function MobileMapControls({ mode, setMode, filter, purpose, applyFilter }) {
  const filterCount = Number(Boolean(filter)) + Number(Boolean(purpose));
  return (
    <>
      <div className="mobile-map-controls" aria-label="Relationship view">
        <button aria-pressed={mode === "list"} onClick={() => setMode("list")}>
          <List size={17} /> List
        </button>
        <button aria-pressed={mode === "graph"} onClick={() => setMode("graph")}>
          <GitFork size={17} /> Graph
        </button>
      </div>
      <details className="mobile-filters">
        <summary>
          <ListFilter size={17} /> Filters{" "}
          {filterCount > 0 && <span className="filter-count">{filterCount}</span>}
        </summary>
        <div className="mobile-filter-fields">
          <label className="input-label">
            Relationship type
            <select
              aria-label="Relationship type"
              value={filter || ""}
              onChange={(event) => applyFilter(event.target.value || null, purpose)}
            >
              <option value="">All types</option>
              {Object.entries(kinds).map(([key, item]) => (
                <option key={key} value={key}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="input-label">
            Function
            <select
              aria-label="Function"
              value={purpose || ""}
              onChange={(event) => applyFilter(filter, event.target.value || null)}
            >
              <option value="">All functions</option>
              {Object.entries(functions).map(([key, item]) => (
                <option key={key} value={key}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </details>
      {filterCount > 0 && (
        <div className="mobile-active-filters">
          {filter && (
            <button
              onClick={() => applyFilter(null, purpose)}
              aria-label={`Clear ${kinds[filter].label} filter`}
            >
              {kinds[filter].label}
              <X size={14} />
            </button>
          )}
          {purpose && (
            <button
              onClick={() => applyFilter(filter, null)}
              aria-label={`Clear ${functions[purpose].label} filter`}
            >
              {functions[purpose].label}
              <X size={14} />
            </button>
          )}
        </div>
      )}
    </>
  );
}

const pageSize = 18;

export function RelationshipList({ list, selected, onInspect }) {
  const [visible, setVisible] = useState(pageSize);
  return (
    <section className="mobile-relationships" aria-label="Relationship list">
      <div className="mobile-results" role="status">
        {list.length} {list.length === 1 ? "relationship" : "relationships"}
      </div>
      {list.length === 0 && <p className="map-empty">No relationships match these filters.</p>}
      <ul>
        {list.slice(0, visible).map((edge) => {
          const item = functions[edge.function];
          return (
            <li key={edge.id}>
              <button
                className={selected?.id === edge.id ? "relationship-current" : undefined}
                onClick={() => onInspect(edge)}
                style={{ "--function": item.color }}
              >
                <span className="relationship-meta">
                  <span className="relationship-function">
                    <i />
                    {item.label}
                  </span>
                  <TypeLabel edge={edge} />
                </span>
                <span className="relationship-pair">
                  <strong>{edge.source}</strong> <ArrowRight size={15} aria-label="to" />{" "}
                  <strong>{edge.target}</strong>
                  <ChevronRight size={18} className="relationship-chevron" aria-hidden="true" />
                </span>
                {edge.review && <span className="relationship-title">{edge.review.title}</span>}
                <span className="relationship-locations">
                  <span>{edge.fromLabel}</span>
                  <span>{edge.toLabel}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {visible < list.length && (
        <button className="quiet-button show-more" onClick={() => setVisible(visible + pageSize)}>
          Show {Math.min(pageSize, list.length - visible)} more
        </button>
      )}
    </section>
  );
}
