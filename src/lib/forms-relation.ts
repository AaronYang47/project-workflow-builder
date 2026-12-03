import { assignmentKey, formAssignmentPhases } from "@/lib/form-assignments";
import type { FormAssignment, WorkflowFile } from "@/types/workflow";

export type IssuedForm = {
  file: string;
  name: string;
  step: string;
  group: string;
  sourceHash: string;
};
export type FormPort = {
  label: string;
  anchorStatus?: string;
  records: { address: string; cells: string[] }[];
};
export type FormRelationship = {
  id: string;
  source: string;
  target: string;
  fromKey: string;
  toKey: string;
  fromLabel: string;
  toLabel: string;
  kind: string;
  function: string;
  description: string;
  basis: string;
  notePages?: number[];
  review?: {
    title: string;
    owner: string;
    action: string;
    status: string;
    left: string;
    right: string;
    notePages?: number[];
  } | null;
};

export type FormsCatalog = {
  forms: Record<string, IssuedForm>;
  ports: Record<string, FormPort>;
  edges: FormRelationship[];
  stages: [string, string[]][];
  release: { title: string; forms: number };
  gaps: { id: string; code: string; name: string; meaning: string }[];
};

export function assignIssuedForm(
  file: WorkflowFile,
  assignment: FormAssignment,
  issuedForms: FormsCatalog["forms"],
): WorkflowFile {
  if (!Object.hasOwn(issuedForms, assignment.code)) return file;
  const phase = formAssignmentPhases(file).find((p) => p.id === assignment.phaseId);
  if (!phase?.departments.some((d) => d.id === assignment.departmentNodeId)) return file;
  const existing = file.formAssignments ?? [];
  if (existing.some((item) => assignmentKey(item) === assignmentKey(assignment))) return file;
  return { ...file, formAssignments: [...existing, assignment] };
}
