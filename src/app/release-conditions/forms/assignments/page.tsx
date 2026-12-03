import { Suspense } from "react";
import { ProjectFormsWorkspace } from "@/components/workflow/forms-relation/project-forms-workspace";

export default function ProjectFormsPage() {
  return (
    <Suspense
      fallback={<p className="p-5 text-sm text-muted-foreground">Loading project forms…</p>}
    >
      <ProjectFormsWorkspace />
    </Suspense>
  );
}
