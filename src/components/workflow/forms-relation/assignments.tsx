"use client";

import Link from "next/link";
import { useCollaborationStore } from "@/lib/collaboration/collaboration-store";
import { Trash2 } from "lucide-react";
import { assignmentKey, formAssignmentPhases } from "@/lib/form-assignments";
import { useFormsCatalog } from "./catalog-provider";
import type { FormAssignment } from "@/types/workflow";

type Phases = ReturnType<typeof formAssignmentPhases>;

export const fieldStyle = "min-h-9 w-full rounded-md border bg-background px-2.5 py-1.5 text-sm";
export function AssignmentTargets({
  phases,
  phaseId,
  departmentId,
  onPhase,
  onDepartment,
}: {
  phases: Phases;
  phaseId: string;
  departmentId: string;
  onPhase: (id: string) => void;
  onDepartment: (id: string) => void;
}) {
  const departments = phases.find((phase) => phase.id === phaseId)?.departments ?? [];
  return (
    <>
      <label className="min-w-0 space-y-1">
        <span className="text-xs font-semibold">Phase</span>
        <select
          className={fieldStyle}
          value={phaseId}
          onChange={(event) => onPhase(event.target.value)}
        >
          <option value="">Choose a phase</option>
          {phases.map((phase) => (
            <option key={phase.id} value={phase.id}>
              {phase.label}
            </option>
          ))}
        </select>
      </label>
      <label className="min-w-0 space-y-1">
        <span className="text-xs font-semibold">Department</span>
        <select
          className={fieldStyle}
          value={departmentId}
          disabled={!departments.length}
          onChange={(event) => onDepartment(event.target.value)}
        >
          <option value="">Choose a department</option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.label}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

export function AssignmentList({
  assignments,
  phases,
  onFocus,
  onRemove,
}: {
  assignments: FormAssignment[];
  phases: Phases;
  onFocus: (code: string) => void;
  onRemove?: (assignment: FormAssignment) => void;
}) {
  const { forms: issuedForms } = useFormsCatalog();
  const room = useCollaborationStore((state) => state.roomId);
  const editor = useCollaborationStore((state) => state.editorPeerId);
  if (!assignments.length)
    return <p className="text-sm text-muted-foreground">No forms assigned.</p>;
  return (
    <ul className="divide-y">
      {assignments.map((assignment) => {
        const { code, phaseId, departmentNodeId } = assignment;
        const phase = phases.find((candidate) => candidate.id === phaseId);
        const department = phase?.departments.find(
          (candidate) => candidate.id === departmentNodeId,
        );
        const query = new URLSearchParams({ executionNode: departmentNodeId });
        if (room !== "local-only") {
          query.set("room", room);
          if (editor) query.set("editor", editor);
        }
        return (
          <li
            key={assignmentKey(assignment)}
            className="flex items-center justify-between gap-3 py-2.5"
          >
            <div className="min-w-0">
              {Object.hasOwn(issuedForms, code) ? (
                <button
                  type="button"
                  className="text-left text-sm font-semibold hover:underline"
                  onClick={() => onFocus(code)}
                >
                  {code} · {issuedForms[code].name}
                </button>
              ) : (
                <p className="text-sm font-semibold">{code}</p>
              )}
              <p className="break-words text-xs text-muted-foreground">
                {phase?.label ?? "Unavailable phase"} ·{" "}
                {department ? (
                  <Link
                    className="underline-offset-2 hover:underline"
                    href={`/?${query}`}
                    prefetch={false}
                  >
                    {department.label}
                  </Link>
                ) : (
                  "Department no longer linked to this phase"
                )}
              </p>
            </div>
            {onRemove && (
              <button
                type="button"
                title="Remove assignment"
                aria-label={`Remove ${code} assignment for ${phase?.label ?? phaseId} / ${department?.label ?? departmentNodeId}`}
                className="rounded-md p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                onClick={() => onRemove(assignment)}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
