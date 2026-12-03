"use client";

import Link from "next/link";
import { GitFork } from "lucide-react";
import { useCollaborationStore } from "@/lib/collaboration/collaboration-store";
import { formsRelationHref } from "@/lib/form-assignments";

export function FormsRelationLink({
  phase,
  department,
  form,
  view = "relation",
  children,
}: {
  phase?: string;
  department?: string;
  form?: string;
  view?: "relation" | "assignments";
  children?: React.ReactNode;
}) {
  const room = useCollaborationStore((state) => state.roomId);
  const editor = useCollaborationStore((state) => state.editorPeerId);
  return (
    <Link
      href={formsRelationHref(room, editor, { phase, department, form }, view)}
      prefetch={false}
      className="inline-flex min-h-7 max-w-full items-center gap-1.5 rounded-md border bg-background px-2 py-1 text-xs font-semibold hover:border-primary/50 hover:text-primary"
    >
      <GitFork className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{children ?? "Forms’ Relation"}</span>
    </Link>
  );
}
