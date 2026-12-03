"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, Download, GitFork } from "lucide-react";
import { formAssignmentPhases, assignmentKey, formsRelationHref } from "@/lib/form-assignments";
import { assignIssuedForm } from "@/lib/forms-relation";
import {
  canEditCollaborativeWorkflow,
  useCollaborationStore,
} from "@/lib/collaboration/collaboration-store";
import { useWorkflowStore } from "@/store/workflow-store";
import type { FormAssignment } from "@/types/workflow";
import { AuthGate } from "../auth-gate";
import { CloudProjectControls } from "../cloud-project-controls";
import { CollaborationControlOverlay } from "../collaboration-control-overlay";
import { AssignmentList, AssignmentTargets } from "./assignments";
import { FormsCatalogProvider, useFormsCatalog } from "./catalog-provider";
import "./studio/studio.css";

export function ProjectFormsWorkspace() {
  const params = useSearchParams();
  const hydrated = useWorkflowStore((state) => state.hydrated);
  const owner = useWorkflowStore((state) => state.workspaceOwnerId);
  const project = useWorkflowStore((state) => state.activeProjectId);
  const scope = {
    initialForm: params.get("form") ?? "",
    initialPhase: params.get("phase") ?? "",
    initialDepartment: params.get("department") ?? "",
  };
  return (
    <AuthGate>
      <CollaborationControlOverlay />
      {hydrated ? (
        <FormsCatalogProvider>
          <ProjectForms key={JSON.stringify([owner, project, scope])} {...scope} />
        </FormsCatalogProvider>
      ) : (
        <p className="p-5 text-sm text-muted-foreground">Loading project forms…</p>
      )}
    </AuthGate>
  );
}

function ProjectForms({
  initialForm,
  initialPhase,
  initialDepartment,
}: {
  initialForm: string;
  initialPhase: string;
  initialDepartment: string;
}) {
  const { forms, stages } = useFormsCatalog();
  const file = useWorkflowStore((state) => state.file);
  const room = useCollaborationStore((state) => state.roomId);
  const editor = useCollaborationStore((state) => state.editorPeerId);
  const canEdit = useCollaborationStore(canEditCollaborativeWorkflow);
  const phases = useMemo(() => formAssignmentPhases(file), [file]);
  const [code, setCode] = useState(Object.hasOwn(forms, initialForm) ? initialForm : "");
  const [phaseId, setPhase] = useState(initialPhase);
  const [departmentId, setDepartment] = useState(initialDepartment);
  const [message, setMessage] = useState("");
  const [all, setAll] = useState(true);
  const stepsParams = new URLSearchParams();
  if (room !== "local-only") {
    stepsParams.set("room", room);
    if (editor) stepsParams.set("editor", editor);
  }

  const phase =
    phases.find((item) => item.id === phaseId) ??
    (!phaseId
      ? phases.find((item) => item.departments.some((department) => department.id === departmentId))
      : undefined);
  const department = phase?.departments.find((item) => item.id === departmentId);
  const assignment =
    code && phase && department
      ? { code, phaseId: phase.id, departmentNodeId: department.id }
      : null;
  const assignments = file.formAssignments ?? [];
  const assigned =
    assignment && assignments.some((item) => assignmentKey(item) === assignmentKey(assignment));
  const visible = all ? assignments : assignments.filter((item) => item.code === code);

  function assign() {
    if (!assignment || !canEditCollaborativeWorkflow(useCollaborationStore.getState())) return;
    const store = useWorkflowStore.getState();
    if (assignIssuedForm(store.file, assignment, forms) === store.file) return;
    store.commit((current) => assignIssuedForm(current, assignment, forms));
    setMessage(`${code} assigned to ${department?.label} in ${phase?.label}.`);
  }

  function remove(item: FormAssignment) {
    if (!canEditCollaborativeWorkflow(useCollaborationStore.getState())) return;
    useWorkflowStore.getState().commit((current) => ({
      ...current,
      formAssignments: (current.formAssignments ?? []).filter(
        (value) => assignmentKey(value) !== assignmentKey(item),
      ),
    }));
    setMessage(`${item.code} assignment removed.`);
  }

  return (
    <div className="forms-studio project-forms-page">
      <header className="app-header project-forms-header">
        <div className="brand">
          <span className="brand-icon">
            <GitFork size={22} />
          </span>
          <div>
            <strong>Falcon</strong>
            <span>Relationship Studio</span>
          </div>
        </div>
        <nav aria-label="L3 forms navigation">
          <Link
            className="quiet-button"
            href={formsRelationHref(room, editor, {
              form: code,
              phase: phase?.id,
              department: department?.id,
            })}
          >
            <ArrowLeft size={16} /> Relationship map
          </Link>
          <Link
            className="quiet-button"
            href={`/release-conditions${stepsParams.size ? `?${stepsParams}` : ""}`}
          >
            L3 Steps
          </Link>
        </nav>
        <CloudProjectControls saveOnly readOnly={!canEdit} />
      </header>
      <main className="project-forms-main">
        <header className="project-forms-title">
          <span className="eyebrow">L3 · {file.graph.metadata.name || "Workflow"}</span>
          <h1>Project forms</h1>
        </header>
        <div className="project-forms-grid">
          <section className="card project-forms-card" aria-labelledby="assign-heading">
            <h2 id="assign-heading">Assign an issued form</h2>
            <form
              className="project-forms-fields"
              onSubmit={(event) => {
                event.preventDefault();
                assign();
              }}
            >
              <label className="input-label">
                Issued form
                <select
                  aria-label="Issued form"
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value);
                    setMessage("");
                  }}
                >
                  <option value="">Choose a form</option>
                  {stages.map(([label, codes]) => (
                    <optgroup key={label} label={label}>
                      {codes.map((item) => (
                        <option key={item} value={item}>
                          {item} · {forms[item].name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <AssignmentTargets
                phases={phases}
                phaseId={phase?.id ?? ""}
                departmentId={department?.id ?? ""}
                onPhase={(id) => {
                  setPhase(id);
                  setDepartment("");
                  setMessage("");
                }}
                onDepartment={(id) => {
                  setDepartment(id);
                  setMessage("");
                }}
              />
              {!phases.length || (phase && !phase.departments.length) ? (
                <p className="subtle">
                  Link a department chapter to an L1 phase to assign this form.
                </p>
              ) : null}
              <div className="draft-actions">
                <button
                  className="primary-button"
                  type="submit"
                  disabled={!canEdit || !assignment || Boolean(assigned)}
                >
                  {assigned ? "Assigned" : "Assign form"}
                </button>
                {code && (
                  <a
                    className="quiet-button"
                    href={`/api/forms/download?code=${encodeURIComponent(code)}`}
                  >
                    <Download size={16} /> Issued template
                  </a>
                )}
              </div>
            </form>
            <p role="status" className="subtle">
              {message}
            </p>
          </section>
          <section className="card project-forms-card" aria-label="Project assignments">
            <div className="project-forms-assignment-heading">
              <h2>Project assignments ({assignments.length})</h2>
              <button
                type="button"
                className="quiet-button"
                aria-pressed={!all}
                onClick={() => setAll(!all)}
                disabled={!code}
              >
                Selected form only
              </button>
            </div>
            <AssignmentList
              assignments={visible}
              phases={phases}
              onFocus={setCode}
              onRemove={canEdit ? remove : undefined}
            />
          </section>
        </div>
      </main>
    </div>
  );
}
