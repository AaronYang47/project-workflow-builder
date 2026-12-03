import { Suspense } from "react";
import { FormsRelationWorkspace } from "@/components/workflow/forms-relation/workspace";

export default function FormsRelationPage() {
  return (
    <Suspense
      fallback={<p className="p-5 text-sm text-muted-foreground">Loading Forms’ Relation…</p>}
    >
      <FormsRelationWorkspace />
    </Suspense>
  );
}
