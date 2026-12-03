"use client";

import { useMemo } from "react";
import { assignmentKey, formAssignmentPhases } from "@/lib/form-assignments";
import { useWorkflowStore } from "@/store/workflow-store";
import { FormsRelationLink } from "./forms-relation-link";

export function AssignedForms({ department, phase }: { department: string; phase?: string }) {
  const file = useWorkflowStore((state) => state.file);
  const assignments = useMemo(() => {
    const relevant = (file.formAssignments ?? []).filter(
      (assignment) =>
        assignment.departmentNodeId === department && (!phase || assignment.phaseId === phase),
    );
    if (!relevant.length) return [];
    const phases = formAssignmentPhases(file);
    return relevant.flatMap((assignment) => {
      const scope = phases.find((candidate) => candidate.id === assignment.phaseId);
      return scope?.departments.some((candidate) => candidate.id === department)
        ? [{ assignment, phaseLabel: scope.label }]
        : [];
    });
  }, [file, department, phase]);

  if (!assignments.length) return null;
  return (
    <section aria-label="Assigned forms" className="border-t bg-muted/35 px-3 py-2">
      <h4 className="mb-1 text-[11px] font-bold text-muted-foreground">Assigned forms</h4>
      <ul className="flex flex-wrap gap-1">
        {assignments.map(({ assignment, phaseLabel }) => (
          <li key={assignmentKey(assignment)} className="max-w-full">
            <FormsRelationLink
              form={assignment.code}
              view="assignments"
              phase={assignment.phaseId}
              department={department}
            >
              {assignment.code} · {phaseLabel}
            </FormsRelationLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
