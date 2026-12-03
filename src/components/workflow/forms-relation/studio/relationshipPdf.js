import { jsPDF } from "jspdf";
import { compareSteps, functions, kinds } from "./model.js";

const pageSize = [1224, 792];
const ink = "#14243a";
const muted = "#47566d";
const reviewColor = "#fff0d5";
const safe = (value) =>
  String(value ?? "")
    .replace(/→/g, " > ")
    .replace(/[–—]/g, "-")
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=")
    .replace(/ /g, " ");
const purposeLabel = (key) => functions[key]?.label ?? "Other relationships";

function font(pdf, size, weight = "normal", color = ink) {
  pdf.setFont("helvetica", weight);
  pdf.setFontSize(size);
  pdf.setTextColor(color);
}
function text(pdf, value, x, y, options) {
  pdf.text(Array.isArray(value) ? value.map(safe) : safe(value), x, y, options);
}
function box(pdf, x, y, width, height, color) {
  pdf.setFillColor(color);
  pdf.rect(x, y, width, height, "F");
}
function horizontal(pdf, y, start = 34, end = 1190, color = "#d8e1eb") {
  pdf.setDrawColor(color);
  pdf.setLineWidth(0.45);
  pdf.line(start, y, end, y);
}
function heading(pdf, title, subtitle) {
  box(pdf, 0, 0, pageSize[0], 8, "#253f64");
  font(pdf, 11, "bold", "#3f5c82");
  text(pdf, "FALCON  /  RELATIONSHIP STUDIO", 34, 30);
  font(pdf, 26, "bold");
  text(pdf, title, 34, 62);
  font(pdf, 11, "normal", muted);
  text(pdf, subtitle, 34, 82);
  text(pdf, "17 × 11 in  /  Landscape", 1190, 30, { align: "right" });
  horizontal(pdf, 96);
}

function sortedForms(steps, { forms, stages }) {
  return stages.flatMap(([, codes]) =>
    [...codes].sort((a, b) => compareSteps(steps[a] || forms[a].step, steps[b] || forms[b].step)),
  );
}

function overview(pdf, list, steps, catalog) {
  const { forms, ports, stages } = catalog;
  const codes = sortedForms(steps, catalog);
  const grid = { x: 138, y: 138, cell: 15.5 };
  const length = codes.length * grid.cell;
  heading(
    pdf,
    "All form relationships",
    `${codes.length} forms  ·  ${list.length} relationships  ·  Read from the row to the column`,
  );
  const positions = new Map(codes.map((code, i) => [code, i]));
  const cells = new Map();
  for (const edge of list) {
    const key = `${edge.source}:${edge.target}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(edge);
  }
  font(pdf, 8.5, "bold", muted);
  text(pdf, "FROM", 34, grid.y - 8);
  text(pdf, "TO", grid.x, grid.y - 23);
  for (const [code, i] of positions) {
    const x = grid.x + i * grid.cell,
      y = grid.y + i * grid.cell;
    if (i % 2 === 0) box(pdf, grid.x, y, length, grid.cell, "#f2f6fa");
    box(pdf, x, y, grid.cell, grid.cell, "#e1e8f0");
    font(pdf, 7.5, "bold");
    text(pdf, code, grid.x - 7, y + 10.6, { align: "right" });
    text(pdf, code, x + 9, grid.y - 6, { angle: 48 });
    font(pdf, 7, "normal", muted);
    text(pdf, steps[code] || forms[code].step, grid.x - 50, y + 10.6, { align: "right" });
  }
  pdf.setDrawColor("#d6e0eb");
  pdf.setLineWidth(0.3);
  for (let i = 0; i <= codes.length; i++) {
    const shift = i * grid.cell;
    pdf.line(grid.x, grid.y + shift, grid.x + length, grid.y + shift);
    pdf.line(grid.x + shift, grid.y, grid.x + shift, grid.y + length);
  }
  for (const links of cells.values()) {
    const { source, target, function: purpose } = links[0];
    const x = grid.x + positions.get(target) * grid.cell;
    const y = grid.y + positions.get(source) * grid.cell;
    const needsReview = links.some(
      (edge) => edge.kind === "review" || edge.kind === "conflict" || anchorWarning(edge, ports),
    );
    const fill = needsReview
      ? "#ffc17a"
      : links.every((edge) => edge.function === purpose)
        ? (functions[purpose]?.color ?? "#dce9f6")
        : "#c4cde1";
    box(pdf, x + 1, y + 1, grid.cell - 2, grid.cell - 2, fill);
    font(pdf, 8.1, "bold");
    text(pdf, links.length, x + grid.cell / 2, y + 10.5, { align: "center" });
  }
  const side = 769;
  font(pdf, 15, "bold");
  text(pdf, "Read the matrix", side, 130);
  const guides = [
    "A number counts the links from the row form to the column form.",
    "Colors identify the business function. Mixed functions use gray.",
    "Amber marks a review item or an anchor that needs checking.",
    "Use a detail export to read the exact endpoints and source locations.",
  ];
  font(pdf, 10, "normal", muted);
  guides.forEach((line, i) => text(pdf, line, side, 151 + i * 16));
  let y = 232;
  for (const [stage, group] of stages) {
    font(pdf, 11, "bold");
    text(pdf, stage, side, y);
    font(pdf, 9, "normal", muted);
    text(pdf, group.join("  ·  "), side, y + 15);
    y += 38;
  }
  font(pdf, 12, "bold");
  text(pdf, "Relationship functions", side, 435);
  Object.entries(functions).forEach(([key, meta], i) => {
    const x = side + Math.floor(i / 6) * 205;
    const yy = 454 + (i % 6) * 19;
    box(pdf, x, yy - 8, 11, 11, meta.color);
    font(pdf, 9.3, "normal", muted);
    text(pdf, `${meta.label} · ${list.filter((edge) => edge.function === key).length}`, x + 17, yy);
  });
}

const anchorWarning = (edge, ports) =>
  [edge.fromKey, edge.toKey].some(
    (key) => ports[key]?.anchorStatus && ports[key].anchorStatus !== "current",
  );

function endpointLines(pdf, code, key, label, steps, width, { ports, forms }) {
  const locations = ports[key]?.records.map((record) => record.address) ?? [];
  const state = ports[key]?.anchorStatus;
  return [
    pdf.splitTextToSize(safe(`${code}  ·  ${steps[code] || forms[code].step}  ·  ${label}`), width),
    pdf.splitTextToSize(
      safe(
        locations.join("  |  ") +
          (state === "partial"
            ? "  |  Additional locations require review"
            : !locations.length
              ? "Source location requires review"
              : ""),
      ),
      width,
    ),
  ];
}

function detail(pdf, label, list, steps, startPage, catalog) {
  const { ports } = catalog;
  const x = { id: 34, from: 115, to: 440, why: 765 };
  let y = 127;
  let page = startPage;
  const start = () => {
    if (page++) pdf.addPage(pageSize, "landscape");
    heading(pdf, label, `${list.length} relationships  ·  Source and destination clause locations`);
    font(pdf, 9, "bold");
    text(pdf, "LINK", x.id + 5, 117);
    text(pdf, "SOURCE FORM & ANCHOR", x.from + 5, 117);
    text(pdf, "DESTINATION FORM & ANCHOR", x.to + 5, 117);
    text(pdf, "BUSINESS REASON / REVIEW", x.why + 5, 117);
    horizontal(pdf, 123);
    y = 128;
  };
  start();
  for (const [index, edge] of list.entries()) {
    font(pdf, 10);
    const from = endpointLines(pdf, edge.source, edge.fromKey, edge.fromLabel, steps, 309, catalog);
    const to = endpointLines(pdf, edge.target, edge.toKey, edge.toLabel, steps, 309, catalog);
    const why = pdf.splitTextToSize(
      safe(
        [
          edge.description,
          edge.review?.title,
          anchorWarning(edge, ports) ? "Evidence anchor review required." : "",
        ]
          .filter(Boolean)
          .join("  ·  "),
      ),
      413,
    );
    const height = Math.max(
      35,
      (from[0].length + from[1].length) * 12 + 13,
      (to[0].length + to[1].length) * 12 + 13,
      why.length * 12 + 13,
    );
    if (y + height > 740) start();
    const review = edge.kind === "review" || edge.kind === "conflict" || anchorWarning(edge, ports);
    if (review || index % 2 === 0) box(pdf, 34, y, 1156, height, review ? reviewColor : "#f4f7fa");
    box(pdf, 34, y, 3, height, functions[edge.function]?.color ?? "#a1b5d4");
    font(pdf, 10, "bold");
    text(pdf, edge.id, x.id + 8, y + 13);
    font(pdf, 8, "normal", muted);
    text(pdf, kinds[edge.kind]?.short || edge.kind, x.id + 8, y + 26);
    for (const [at, lines] of [
      [x.from, from],
      [x.to, to],
    ]) {
      font(pdf, 10, "bold");
      text(pdf, lines[0], at + 5, y + 13, { lineHeightFactor: 1.2 });
      font(pdf, 8.5, "normal", muted);
      text(pdf, lines[1], at + 5, y + 13 + 12 * lines[0].length, { lineHeightFactor: 1.3 });
    }
    font(pdf, 10);
    text(pdf, why, x.why + 5, y + 13, { lineHeightFactor: 1.2 });
    horizontal(pdf, y + height);
    y += height;
  }
  return page;
}

export function buildRelationshipPdf({ mode, list, steps = {}, label, catalog }) {
  const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: pageSize, compress: true });
  pdf.setProperties({
    title: label,
    subject: "Falcon form relationships",
    creator: "Falcon Relationship Studio",
  });
  let page = 0;
  if (mode === "overview") overview(pdf, list, steps, catalog);
  else if (mode === "grouped") {
    const groups = Map.groupBy
      ? Map.groupBy(list, (edge) => edge.function)
      : list.reduce(
          (map, edge) => map.set(edge.function, [...(map.get(edge.function) || []), edge]),
          new Map(),
        );
    for (const key of [
      ...Object.keys(functions),
      ...[...groups.keys()].filter((key) => !functions[key]),
    ]) {
      if (groups.has(key))
        page = detail(pdf, purposeLabel(key), groups.get(key), steps, page, catalog);
    }
  } else detail(pdf, label, list, steps, page, catalog);
  const total = pdf.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    pdf.setPage(i);
    horizontal(pdf, 753);
    font(pdf, 8.5, "normal", muted);
    text(pdf, "FALCON  /  Print at actual size on 11 × 17 in paper", 34, 770);
    text(pdf, `${i} / ${total}`, 1190, 770, { align: "right" });
  }
  return pdf;
}
