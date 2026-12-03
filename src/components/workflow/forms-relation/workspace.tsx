"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useCollaborationStore } from "@/lib/collaboration/collaboration-store";
import { formsRelationHref } from "@/lib/form-assignments";
import { useWorkflowStore } from "@/store/workflow-store";
import { AuthGate } from "../auth-gate";
import { CollaborationControlOverlay } from "../collaboration-control-overlay";
import { FormsCatalogProvider } from "./catalog-provider";

const Studio = dynamic(() => import("./studio/studio.jsx"), { ssr: false });

export function FormsRelationWorkspace() {
  const params = useSearchParams();
  const hydrated = useWorkflowStore((state) => state.hydrated);
  const owner = useWorkflowStore((state) => state.workspaceOwnerId);
  const project = useWorkflowStore((state) => state.activeProjectId);
  const room = useCollaborationStore((state) => state.roomId);
  const editor = useCollaborationStore((state) => state.editorPeerId);
  const phase = params.get("phase") ?? "";
  const department = params.get("department") ?? "";
  const form = params.get("form") ?? "";
  const navigation = new URLSearchParams();
  if (room !== "local-only") {
    navigation.set("room", room);
    if (editor) navigation.set("editor", editor);
  }
  const stepsHref = `/release-conditions${navigation.size ? `?${navigation}` : ""}`;

  return (
    <AuthGate>
      <CollaborationControlOverlay />
      {hydrated ? (
        <FormsCatalogProvider>
          <Studio
            key={JSON.stringify([owner, project, phase, department, form])}
            stepsHref={stepsHref}
            initialForm={form}
            assignmentHref={(selected) =>
              formsRelationHref(
                room,
                editor,
                {
                  form: selected || form,
                  phase,
                  department,
                },
                "assignments",
              )
            }
          />
        </FormsCatalogProvider>
      ) : (
        <p className="p-5 text-sm text-muted-foreground">Loading project forms…</p>
      )}
    </AuthGate>
  );
}
