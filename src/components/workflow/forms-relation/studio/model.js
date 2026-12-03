export const kinds = {
  reference: { label: "Clause references", short: "Reference", color: "#8ea7d8" },
  shared: { label: "Shared fields", short: "Shared field", color: "#8dd5ca" },
  gate: { label: "Signing dependencies", short: "Signing gate", color: "#b5a1fa" },
  handoff: { label: "Workflow handoffs", short: "Handoff", color: "#68b8ff" },
  conflict: { label: "Conflicts", short: "Conflict", color: "#ffc17a" },
  review: { label: "Needs review", short: "Needs review", color: "#d9ba8b" },
};
// Twelve hues chosen for the largest separation that works on both the dark map and the
// white PDF (OKLab ΔE ≥ 13 between any two, normal vision). Gray is shared project data.
export const functions = {
  record: { label: "Shared project data", color: "#7d8898" },
  commercial: { label: "Qualification & estimating", color: "#51bb9a" },
  contract: { label: "Contract scope & precedence", color: "#0f74c5" },
  payment: { label: "Payments & holdback", color: "#cb8055" },
  design: { label: "Design & specifications", color: "#8567eb" },
  production: { label: "Production & quality", color: "#349c11" },
  release: { label: "FOB yard & module release", color: "#30aff8" },
  site: { label: "Site delivery & installation", color: "#a04c9a" },
  safety: { label: "Safety & incidents", color: "#dc4269" },
  changes: { label: "Changes & revisions", color: "#abac1d" },
  warranty: { label: "Warranty & service", color: "#ba91d8" },
  closeout: { label: "Closeout & records", color: "#81720e" },
};
export const matchesFilters = (edge, filter, purpose) =>
  (!filter || edge.kind === filter) && (!purpose || edge.function === purpose);
const supplementarySteps = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
];

export function compareSteps(a, b) {
  if (a.startsWith("SD-") && b.startsWith("SD-")) {
    return (
      supplementarySteps.indexOf(a.slice(3)) - supplementarySteps.indexOf(b.slice(3)) ||
      a.localeCompare(b)
    );
  }
  return a.localeCompare(b, undefined, { numeric: true });
}

export function validStep(forms, code, value) {
  const base = forms[code]?.step;
  if (typeof value !== "string" || !base) return false;
  return base.startsWith("SD-")
    ? value.startsWith("SD-") && supplementarySteps.includes(value.slice(3))
    : /^\d\.\d{2}$/.test(value) && value[0] === base[0];
}

export const connects = (edge, code) => edge.source === code || edge.target === code;

export function portsFor(code, list) {
  const ports = new Map();
  for (const edge of list) {
    if (edge.source === code && !ports.has(edge.fromKey)) ports.set(edge.fromKey, edge.fromLabel);
    if (edge.target === code && !ports.has(edge.toKey)) ports.set(edge.toKey, edge.toLabel);
  }
  return Array.from(ports, ([key, label]) => ({ key, label }));
}

export function endpoint(edge, side) {
  return side === "source"
    ? { code: edge.source, port: edge.fromKey, label: edge.fromLabel }
    : { code: edge.target, port: edge.toKey, label: edge.toLabel };
}
