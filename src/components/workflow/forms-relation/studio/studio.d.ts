import type { ComponentType } from "react";

declare const FormsStudio: ComponentType<{
  stepsHref: string;
  initialForm: string;
  assignmentHref: (form?: string) => string;
}>;

export default FormsStudio;
