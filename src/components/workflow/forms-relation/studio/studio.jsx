"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useWorkflowStore } from "@/store/workflow-store";
import {
  canEditCollaborativeWorkflow,
  useCollaborationStore,
} from "@/lib/collaboration/collaboration-store";
import { CloudProjectControls } from "../../cloud-project-controls";
import { useFormsCatalog } from "../catalog-provider";
import { ReactFlowProvider } from "@xyflow/react";
import {
  Box,
  Download,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  FileText,
  GitFork,
  LibraryBig,
  ListFilter,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  PanelTopClose,
  PanelTopOpen,
  Search,
  SlidersHorizontal,
  X,
  ArrowLeft,
} from "lucide-react";
import "@xyflow/react/dist/style.css";
import "./studio.css";
import FlowMap from "./FlowMap";
import Inspector, { TypeLabel } from "./Inspector";
import StepEditor from "./StepEditor";
import PdfExport from "./PdfExport";
import { MobileMapControls, MobileSheet, RelationshipList } from "./MobileWorkspace";
import { SourceEvidence } from "./evidence";
import { compareSteps, connects, functions, kinds, matchesFilters } from "./model";

const emptyDrafts = { steps: {}, modules: {}, history: [] };

const mobileViewport =
  "(max-width: 780px), (max-height: 500px) and (hover: none) and (pointer: coarse)";

function Library({ focus, steps, query, setQuery, onOpen }) {
  const { forms, stages } = useFormsCatalog();
  const [collapsed, setCollapsed] = useState({});
  const lower = query.trim().toLowerCase();
  const groups = stages.map(([stage, codes]) => [
    stage,
    codes
      .filter(
        (code) =>
          !lower ||
          `${code} ${forms[code].name} ${steps[code] || forms[code].step || ""}`
            .toLowerCase()
            .includes(lower),
      )
      .sort((a, b) => compareSteps(steps[a] || forms[a].step || a, steps[b] || forms[b].step || b)),
  ]);
  return (
    <aside className="library" aria-label="Form library">
      <div className="library-heading">
        <span>FORM LIBRARY</span>
        <span>{Object.keys(forms).length}</span>
      </div>
      <label className="search-box">
        <Search size={16} />
        <input
          aria-label="Find a form"
          type="search"
          autoComplete="off"
          placeholder="Find a form"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {query && (
          <button className="icon-button" aria-label="Clear search" onClick={() => setQuery("")}>
            <X size={13} />
          </button>
        )}
      </label>
      <div className="library-scroll">
        {groups.every(([, codes]) => codes.length === 0) && (
          <p className="library-empty" role="status">
            No forms match your search.
          </p>
        )}
        {groups.map(([stage, ordered], i) => {
          if (!ordered.length) return null;
          const open = Boolean(lower) || !(collapsed[i] ?? ![1, 2].includes(i));
          return (
            <section className="library-group" key={stage}>
              <button
                className="library-stage"
                aria-expanded={open}
                aria-disabled={Boolean(lower)}
                onClick={() => {
                  if (!lower) setCollapsed({ ...collapsed, [i]: open });
                }}
              >
                {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                <span>{stage}</span>
                <small>{ordered.length}</small>
              </button>
              {open && (
                <ul>
                  {ordered.map((code) => (
                    <li key={code}>
                      <button
                        className={focus === code ? "library-selected" : undefined}
                        onClick={() => onOpen(code)}
                        aria-label={`Open ${code} ${forms[code].name}`}
                      >
                        <FileText size={14} />
                        <strong>
                          {code}
                          <small className="library-form-name">{forms[code].name}</small>
                        </strong>
                        <span>{steps[code] || forms[code].step || ""}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </aside>
  );
}

const panelKey = "falcon-forms-panels";
function readPanels() {
  try {
    return {
      header: true,
      library: true,
      inspector: true,
      ...JSON.parse(localStorage.getItem(panelKey) || "{}"),
    };
  } catch {
    return { header: true, library: true, inspector: true };
  }
}

function PanelToggles({ panels, toggle, floating = false }) {
  const items = [
    ["library", "left panel", PanelLeftOpen, PanelLeftClose],
    ["header", "top bar", PanelTopOpen, PanelTopClose],
    ["inspector", "right panel", PanelRightOpen, PanelRightClose],
  ];
  return (
    <div
      className={`panel-toggles ${floating ? "panel-toggles-floating" : ""}`}
      role="group"
      aria-label="Show or hide panels"
    >
      {items.map(([key, label, Open, Close]) => {
        const Icon = panels[key] ? Close : Open;
        const text = `${panels[key] ? "Hide" : "Show"} ${label}`;
        return (
          <button
            key={key}
            className="icon-button"
            aria-label={text}
            title={text}
            aria-pressed={!panels[key]}
            onClick={() => toggle(key)}
          >
            <Icon size={17} />
          </button>
        );
      })}
    </div>
  );
}

function Route() {
  return (
    <div className="workflow-route" aria-label="Workflow summary">
      <span>Sales</span>
      <i />
      <span>Technical</span>
      <i />
      <span>Production</span>
      <i />
      <strong>FOB yard</strong>
      <span className="route-branch">
        <i /> Site only if contracted
      </span>
    </div>
  );
}

function ConflictRegister({ selected, open, locate, reviewEdges }) {
  const { gaps, ports } = useFormsCatalog();
  return (
    <div className="register">
      <header>
        <h2>Conflicts & review</h2>
        <p>Compare documented differences and review items before issuing the forms.</p>
      </header>
      <div className="register-legend">
        <span>
          <i /> {reviewEdges.filter((edge) => edge.kind === "conflict").length} confirmed
          discrepancy
        </span>
        <span>
          <i /> {reviewEdges.filter((edge) => edge.kind === "review").length} review items
        </span>
      </div>
      <ol>
        {reviewEdges
          .slice()
          .sort((a, b) => Number(b.kind === "conflict") - Number(a.kind === "conflict"))
          .map((edge) => (
            <li key={edge.id} className={selected?.id === edge.id ? "register-current" : ""}>
              <button
                className="case-row"
                onClick={() => open(edge)}
                aria-pressed={selected?.id === edge.id}
              >
                <CircleAlert size={20} />
                <div>
                  <strong>{edge.review.title}</strong>
                  <span>
                    {edge.source} · {edge.fromLabel} / {edge.target} · {edge.toLabel}
                  </span>
                  <small>{edge.review.owner}</small>
                </div>
                <TypeLabel edge={edge} />
              </button>
              {selected?.id === edge.id && (
                <button className="quiet-button locate" onClick={() => locate(edge)}>
                  Locate on map
                </button>
              )}
            </li>
          ))}
      </ol>
      <details className="source-gaps">
        <summary>
          References without supplied templates · {new Set(gaps.map((gap) => gap.name)).size}{" "}
          documents
        </summary>
        <ul>
          {gaps.map((gap) => (
            <li key={gap.id}>
              <strong>
                {gap.name} · {gap.meaning}
              </strong>
              <div>
                {gap.code} · {ports[gap.port].label}
              </div>
              <SourceEvidence port={gap.port} code={gap.code} />
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function Studio({ stepsHref, assignmentHref, initialForm }) {
  const { forms, edges } = useFormsCatalog();
  const reviewEdges = edges.filter((edge) => edge.review);
  const initialEdge =
    reviewEdges.find((edge) => edge.kind === "conflict") || reviewEdges[0] || edges[0];
  const form = Object.hasOwn(forms, initialForm) ? initialForm : null;
  const canEdit = useCollaborationStore(canEditCollaborativeWorkflow);
  const drafts = useWorkflowStore((state) => state.file.formRelationDrafts ?? emptyDrafts);
  const [view, setView] = useState(form ? "form" : "pair");
  const [page, setPage] = useState("map");
  const [selected, setSelected] = useState(() =>
    form ? edges.find((edge) => connects(edge, form)) : initialEdge,
  );
  const [focus, setFocus] = useState(form || initialEdge.target);
  const [hoverPort, setHoverPort] = useState(null);
  const [chosenPort, setChosenPort] = useState(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(null);
  const [purpose, setPurpose] = useState(null);
  const [tab, setTab] = useState("evidence");
  const [editing, setEditing] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [mobile, setMobile] = useState(() => matchMedia(mobileViewport).matches);
  const [mobileMode, setMobileMode] = useState("list");
  const [sheet, setSheet] = useState(null);
  const [panels, setPanels] = useState(readPanels);
  const togglePanel = (key) => setPanels((previous) => ({ ...previous, [key]: !previous[key] }));

  useEffect(() => {
    try {
      localStorage.setItem(panelKey, JSON.stringify(panels));
    } catch {
      /* layout preference only */
    }
  }, [panels]);

  useEffect(() => {
    const media = matchMedia(mobileViewport);
    const update = () => {
      setMobile(media.matches);
      setSheet(null);
    };
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  function returnToTop() {
    if (mobile) window.scrollTo(0, 0);
  }
  function showMap() {
    returnToTop();
    setPage("map");
    setView("overview");
    setSelected(null);
    setFocus(null);
    setChosenPort(null);
    setHoverPort(null);
  }
  function selectPair(edge) {
    if (!edge) return;
    setPage("map");
    setView("pair");
    setSelected(edge);
    setFocus(edge.target);
    setChosenPort(null);
    setHoverPort(null);
    setTab("evidence");
    if (filter !== edge.kind) setFilter(null);
    if (purpose !== edge.function) setPurpose(null);
  }
  function showPairGraph(edge) {
    setSheet(null);
    setMobileMode("graph");
    selectPair(edge);
    returnToTop();
  }
  function showRegister() {
    returnToTop();
    setPage("register");
    setSelected(selected?.review ? selected : initialEdge);
    setTab("evidence");
  }
  function openForm(code) {
    setPage("map");
    setView("form");
    setFocus(code);
    setFilter(null);
    setPurpose(null);
    setChosenPort(null);
    setHoverPort(null);
    setTab("evidence");
    setSelected(
      edges.find((edge) => edge.kind === "conflict" && connects(edge, code)) ||
        edges.find((edge) => connects(edge, code)),
    );
  }
  function openFromLibrary(code) {
    setSheet(null);
    setQuery("");
    setMobileMode("list");
    openForm(code);
    returnToTop();
  }
  function inspectEdge(edge) {
    setSelected(edge);
    setTab("evidence");
    if (mobile) setSheet("evidence");
  }
  function openPort(code, port) {
    const list = edges.filter((edge) => edge.fromKey === port || edge.toKey === port);
    setPage("map");
    setView("form");
    setFocus(code);
    setChosenPort(port);
    setFilter(null);
    setPurpose(null);
    setHoverPort(null);
    setTab("evidence");
    setSelected(list.find((edge) => edge.kind === "conflict") || list[0]);
  }
  function applyFilter(kind, func) {
    setFilter(kind);
    setPurpose(func);
    if (mobile || (!kind && !func) || view === "overview") return;
    const local =
      view === "pair"
        ? edges.filter((edge) => connects(edge, selected.source) && connects(edge, selected.target))
        : edges.filter(
            (edge) =>
              connects(edge, focus) &&
              (!chosenPort || [edge.fromKey, edge.toKey].includes(chosenPort)),
          );
    const candidate = local.find((edge) => matchesFilters(edge, kind, func));
    if (candidate) {
      setSelected(candidate);
      setTab("evidence");
    } else {
      setView("overview");
      setSelected(null);
      setFocus(null);
      setChosenPort(null);
    }
  }
  const relevant =
    view === "pair" && selected
      ? edges.filter((edge) => connects(edge, selected.source) && connects(edge, selected.target))
      : [];
  const mobileList = (
    view === "pair"
      ? relevant
      : view === "form"
        ? edges.filter(
            (edge) =>
              connects(edge, focus) &&
              (!chosenPort || [edge.fromKey, edge.toKey].includes(chosenPort)),
          )
        : edges
  )
    .filter((edge) => matchesFilters(edge, filter, purpose))
    .sort((a, b) => Number(Boolean(b.review)) - Number(Boolean(a.review)));
  const listKey = [
    view,
    focus,
    view === "pair" ? selected?.source : "",
    chosenPort,
    filter,
    purpose,
  ].join(":");
  const queryKey = query.trim().toLowerCase();
  const matches = queryKey
    ? Object.keys(forms).filter((code) =>
        `${code} ${forms[code].name} ${drafts.steps[code] || forms[code].step || ""}`
          .toLowerCase()
          .includes(queryKey),
      )
    : null;

  function audit(label) {
    return {
      id: Date.now() + "-" + Math.random().toString(16).slice(2),
      at: new Date().toISOString(),
      label,
    };
  }
  function saveDraft(change) {
    if (!canEditCollaborativeWorkflow(useCollaborationStore.getState())) return;
    useWorkflowStore.getState().commit((file) => ({
      ...file,
      formRelationDrafts: change(file.formRelationDrafts ?? emptyDrafts),
    }));
  }
  function saveSteps(steps, changes) {
    const entry = audit(
      changes.map((change) => `${change.code} ${change.before} → ${change.after}`).join(" · "),
    );
    saveDraft((prev) => ({ ...prev, steps, history: [entry, ...prev.history] }));
    setEditing(false);
  }
  function saveModule(point, draft) {
    const entry = audit(`${point.code} · ${point.label} · ${draft.reason}`);
    saveDraft((prev) => ({
      ...prev,
      modules: { ...prev.modules, [point.port]: { ...point, ...draft } },
      history: [entry, ...prev.history],
    }));
  }
  function exportDraft() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(drafts, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "Falcon workspace drafts.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  const showHeader = mobile || panels.header;
  const showLibrary = !mobile && panels.library;
  const showInspector = !mobile && panels.inspector;
  const layoutClass = [
    "studio-layout",
    !showLibrary && "hide-library",
    !showInspector && "hide-inspector",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="forms-studio" aria-label="Forms’ Relation">
      <div className="app-shell">
        {!showHeader && <PanelToggles panels={panels} toggle={togglePanel} floating />}
        {showHeader && (
          <header className="app-header">
            <div className="brand">
              <span className="brand-icon">
                <Box size={22} />
              </span>
              <div>
                <strong>Falcon</strong>
                <span>Relationship Studio</span>
              </div>
            </div>
            <nav aria-label="Workspace views">
              <button
                className={page === "map" ? "nav-active" : ""}
                aria-current={page === "map" ? "page" : undefined}
                onClick={showMap}
              >
                <GitFork size={17} />
                {mobile ? "Workflow" : "Workflow map"}
              </button>
              {mobile && (
                <button aria-haspopup="dialog" onClick={() => setSheet("library")}>
                  <LibraryBig size={17} /> Forms
                </button>
              )}
              <button
                className={page === "register" ? "nav-active" : ""}
                aria-current={page === "register" ? "page" : undefined}
                onClick={showRegister}
              >
                <CircleAlert size={17} />
                {mobile ? "Review" : "Conflicts & review"}
                <span className="nav-count">{reviewEdges.length}</span>
              </button>
              {mobile && (
                <Link
                  className="mobile-project-link"
                  href={assignmentHref(focus ?? undefined)}
                  aria-label="Project forms"
                >
                  Assign
                </Link>
              )}
            </nav>
            <button
              className="quiet-button export-pdf"
              aria-haspopup="dialog"
              onClick={() => setPrinting(true)}
            >
              <Download size={16} /> PDF
            </button>
            <button
              className="quiet-button edit-steps"
              disabled={!canEdit}
              onClick={() => setEditing(true)}
            >
              <SlidersHorizontal size={16} /> Edit steps
            </button>
            <div className="account studio-project-tools">
              <Link className="quiet-button" href={assignmentHref(focus ?? undefined)}>
                Project forms
              </Link>
              <Link
                className="quiet-button"
                href={stepsHref}
                aria-label="L3 Steps"
                title="L3 Steps"
              >
                <ArrowLeft size={16} /> <span className="studio-tool-label">L3 Steps</span>
              </Link>
              <div className="studio-save">
                <CloudProjectControls saveOnly readOnly={!canEdit} />
              </div>
            </div>
            {!mobile && <PanelToggles panels={panels} toggle={togglePanel} />}
          </header>
        )}

        <div className={layoutClass}>
          {showLibrary && (
            <Library
              focus={focus}
              steps={drafts.steps}
              query={query}
              setQuery={setQuery}
              onOpen={openForm}
            />
          )}
          <main className="workspace">
            {page === "map" ? (
              <>
                <header className="map-header">
                  <div className="map-heading">
                    <div>
                      <span className="eyebrow">DOCUMENT WORKFLOW</span>
                      <h1>
                        {view === "overview"
                          ? "All forms"
                          : view === "form"
                            ? forms[focus].name
                            : "Contract relationships"}
                      </h1>
                    </div>
                    {view === "pair" && (
                      <span className="pair-count">
                        {mobile
                          ? `${selected.source} / ${selected.target}`
                          : `${relevant.length} relationships`}
                      </span>
                    )}
                    {view === "overview" && (
                      <span className="pair-count">
                        {Object.keys(forms).length} forms · {edges.length} relationships
                      </span>
                    )}
                  </div>
                  <Route />
                </header>
                {mobile ? (
                  <div className="mobile-toolbar">
                    <MobileMapControls
                      mode={mobileMode}
                      setMode={setMobileMode}
                      filter={filter}
                      purpose={purpose}
                      applyFilter={applyFilter}
                    />
                  </div>
                ) : (
                  <>
                    <div className="filters" aria-label="Relationship filters">
                      <ListFilter size={16} aria-hidden="true" />
                      <button aria-pressed={!filter} onClick={() => applyFilter(null, purpose)}>
                        All
                      </button>
                      {Object.entries(kinds).map(([key, meta]) => (
                        <button
                          key={key}
                          style={{ "--pill-accent": meta.color }}
                          aria-pressed={filter === key}
                          onClick={() => applyFilter(key, purpose)}
                        >
                          {meta.label}
                        </button>
                      ))}
                      <details className="functional-filters">
                        <summary>
                          <i
                            style={{ "--function": purpose ? functions[purpose].color : "#96b8ec" }}
                          />
                          {purpose ? functions[purpose].label : "Filter by function · color legend"}
                        </summary>
                        <div aria-label="Filter relationships by function">
                          <button aria-pressed={!purpose} onClick={() => applyFilter(filter, null)}>
                            All functions
                          </button>
                          {Object.entries(functions).map(([key, item]) => (
                            <button
                              key={key}
                              style={{ "--function": item.color }}
                              aria-pressed={purpose === key}
                              onClick={() => applyFilter(filter, key)}
                            >
                              <i />
                              {item.label}
                            </button>
                          ))}
                        </div>
                      </details>
                    </div>
                  </>
                )}
                {mobile && view !== "overview" && (
                  <div className="mobile-scope">
                    <button className="quiet-button" onClick={showMap}>
                      All relationships
                    </button>
                    {chosenPort && (
                      <button className="quiet-button" onClick={() => openForm(focus)}>
                        Clear section
                      </button>
                    )}
                    {mobileMode === "graph" && selected && (
                      <button className="quiet-button" onClick={() => inspectEdge(selected)}>
                        Details
                      </button>
                    )}
                  </div>
                )}
                {mobile && mobileMode === "list" ? (
                  <RelationshipList
                    key={listKey}
                    list={mobileList}
                    selected={selected}
                    onInspect={inspectEdge}
                  />
                ) : (
                  <FlowMap
                    view={view}
                    selected={selected}
                    focus={focus}
                    filter={filter}
                    purpose={purpose}
                    steps={drafts.steps}
                    chosenPort={chosenPort}
                    hoverPort={hoverPort}
                    setHoverPort={setHoverPort}
                    openPort={openPort}
                    onOpen={openForm}
                    onSelect={(edge) => {
                      selectPair(edge);
                      if (mobile) setSheet("evidence");
                    }}
                    matches={matches}
                    onReturn={showMap}
                    mobile={mobile}
                    layoutSignature={`${showHeader}${showLibrary}${showInspector}`}
                  />
                )}
                {(!mobile || mobileMode === "graph") && (
                  <footer className="map-footer">
                    <span>
                      <i className="legend-swatch flow-key" /> Directed handoff
                    </span>
                    <span>
                      <i className="legend-swatch conflict-key" /> Conflict label · stationary line
                    </span>
                    <span>
                      <i className="legend-swatch optional-key" /> Site applies only if contracted
                    </span>
                  </footer>
                )}
              </>
            ) : (
              <ConflictRegister
                reviewEdges={reviewEdges}
                selected={selected}
                open={inspectEdge}
                locate={mobile ? showPairGraph : selectPair}
              />
            )}
          </main>
          {showInspector && (
            <Inspector
              edge={selected}
              drafts={drafts}
              canEdit={canEdit}
              tab={tab}
              setTab={setTab}
              saveModule={saveModule}
              exportDraft={exportDraft}
            />
          )}
        </div>
        {mobile && sheet === "library" && (
          <MobileSheet id="forms-sheet" title="Forms" onClose={() => setSheet(null)}>
            <div className="mobile-studio-project-tools">
              <Link className="quiet-button" href={stepsHref}>
                <ArrowLeft size={16} /> L3 Steps
              </Link>
            </div>
            <Library
              focus={focus}
              steps={drafts.steps}
              query={query}
              setQuery={setQuery}
              onOpen={openFromLibrary}
            />
          </MobileSheet>
        )}
        {mobile && sheet === "evidence" && selected && (
          <MobileSheet
            id="evidence-sheet"
            title="Relationship details"
            onClose={() => setSheet(null)}
          >
            <Inspector
              edge={selected}
              drafts={drafts}
              canEdit={canEdit}
              tab={tab}
              setTab={setTab}
              saveModule={saveModule}
              exportDraft={exportDraft}
              onLocate={() => showPairGraph(selected)}
            />
          </MobileSheet>
        )}
        {printing && (
          <PdfExport
            current={page === "register" ? reviewEdges : mobileList}
            steps={drafts.steps}
            onClose={() => setPrinting(false)}
          />
        )}
        {editing && (
          <StepEditor steps={drafts.steps} onClose={() => setEditing(false)} onSave={saveSteps} />
        )}
      </div>
    </div>
  );
}

export default function FormsStudio(props) {
  return (
    <ReactFlowProvider>
      <Studio {...props} />
    </ReactFlowProvider>
  );
}
