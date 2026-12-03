import { departmentIdentity, linkedNodeIds } from "@/lib/l1-department-swimlane-model";
import { orderHighLevelNodes } from "@/lib/high-level-workflow";
import { isReleaseConditionChapter } from "@/lib/release-condition-inbox";
import type { FormAssignment, WorkflowFile } from "@/types/workflow";

export function formAssignmentPhases(file: WorkflowFile) {
  const graph = file.highLevel?.graph;
  if (!graph) return [];
  const nodes = new Map(file.graph.nodes.map((node) => [node.id, node]));
  return orderHighLevelNodes(graph.nodes, graph.edges)
    .filter((phase) => phase.type === "phase")
    .map((phase) => ({
      id: phase.id,
      label: phase.title.trim() || "Untitled phase",
      departments: linkedNodeIds(phase, file, nodes).flatMap((id) => {
        const node = nodes.get(id);
        if (!node || (!isReleaseConditionChapter(node) && node.type !== "qualification")) return [];
        const { label } = departmentIdentity(node);
        const title = node.title.trim();
        return [{ id, label: title && title !== label ? `${label} · ${title}` : label }];
      }),
    }));
}

export function assignmentKey(assignment: FormAssignment) {
  return JSON.stringify([assignment.code, assignment.phaseId, assignment.departmentNodeId]);
}

export function formsRelationHref(
  room: string,
  editor: string | null,
  context: { phase?: string; department?: string; form?: string } = {},
  view: "relation" | "assignments" = "relation",
) {
  const params = new URLSearchParams();
  if (room !== "local-only") {
    params.set("room", room);
    if (editor) params.set("editor", editor);
  }
  for (const [key, value] of Object.entries(context)) {
    if (value) params.set(key, value);
  }
  return `/release-conditions/forms${view === "assignments" ? "/assignments" : ""}${params.size ? `?${params}` : ""}`;
}
