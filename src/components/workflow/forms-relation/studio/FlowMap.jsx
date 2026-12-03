import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Background,
  BaseEdge,
  Controls,
  EdgeLabelRenderer,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  useReactFlow,
  useUpdateNodeInternals,
} from "@xyflow/react";
import { FileText } from "lucide-react";
import { useFormsCatalog } from "../catalog-provider";
import { compareSteps, connects, functions, kinds, matchesFilters, portsFor } from "./model";

function holdButtonPointer(event) {
  if (event.button !== 0 || !event.isPrimary) return;
  event.stopPropagation();
  event.currentTarget.setPointerCapture(event.pointerId);
}

function FormNode({ id, data }) {
  const update = useUpdateNodeInternals();
  const portSignature = data.ports.map((port) => port.key).join(" ");
  useEffect(() => {
    update(id);
  }, [id, portSignature, update]);
  // Hover is tracked on the whole card so moving across padding or the gaps
  // between sections keeps the card's highlight instead of clearing it.
  return (
    <div
      className={`form-node ${data.isActive ? "form-active" : ""} ${data.dim ? "form-dim" : ""}`}
      onPointerEnter={() => data.onHoverPort("form:" + id)}
      onPointerLeave={() => data.onHoverPort(null)}
    >
      <Ports anchor="document" hidden />
      <button
        className="node-header nodrag nopan"
        onPointerDown={holdButtonPointer}
        onMouseDown={(event) => event.stopPropagation()}
        onClick={() => data.onOpen(id)}
        aria-label={`Explore ${id} ${data.name}`}
        onFocus={() => data.onHoverPort("form:" + id)}
        onBlur={() => data.onHoverPort(null)}
        onPointerEnter={() => data.onHoverPort("form:" + id)}
      >
        <span className="form-identity">
          <FileText size={15} />
          <strong>{id}</strong>
          <span>{data.step || "Tracker"}</span>
        </span>
        <span className="node-title">{data.name}</span>
      </button>
      {data.ports.map((port) => (
        <div
          key={port.key}
          className={`port-row ${data.activePorts.includes(port.key) ? "active-port" : ""}`}
          style={{ "--active-port-color": data.portColors[port.key] || "#95afd6" }}
        >
          <Ports anchor={port.key} />
          <button
            className="node-section nodrag nopan"
            onPointerDown={holdButtonPointer}
            onMouseDown={(event) => event.stopPropagation()}
            aria-label={`${id} ${port.label}`}
            onFocus={() => data.onHoverPort(port.key)}
            onBlur={() => data.onHoverPort(null)}
            onPointerEnter={() => data.onHoverPort(port.key)}
            onClick={() => data.onPort(id, port.key)}
          >
            {port.label}
          </button>
        </div>
      ))}
    </div>
  );
}

function Ports({ anchor, hidden = false }) {
  return [Position.Left, Position.Right].flatMap((side) =>
    ["source", "target"].map((type) => (
      <Handle
        key={side + type}
        id={`${anchor}-${side}-${type}`}
        type={type}
        position={side}
        isConnectable={false}
        className={hidden ? "document-port" : undefined}
      />
    )),
  );
}

function StageNode({ data }) {
  return (
    <div className="stage-node">
      <strong>{data.label}</strong>
      {data.optional && <span>If contracted</span>}
    </div>
  );
}

function RelationshipEdge({
  id,
  sourceX,
  sourceY,
  sourcePosition,
  targetX,
  targetY,
  targetPosition,
  markerEnd,
  data,
}) {
  const sameSide = sourcePosition === targetPosition;
  const arc = sameSide
    ? Math.min(data.compact ? 51 : 98, 56 + Math.abs(targetY - sourceY) * 0.08)
    : Math.max(46, Math.abs(targetX - sourceX) * 0.48);
  const bend = data.bend || 0;
  const out = sourcePosition === Position.Left ? -arc : arc;
  const incoming = targetPosition === Position.Left ? -arc : arc;
  const path = `M ${sourceX} ${sourceY} C ${sourceX + out} ${sourceY + bend}, ${targetX + incoming} ${targetY + bend}, ${targetX} ${targetY}`;
  const x = (sourceX + targetX) / 2 + (out + incoming) * 0.375;
  const y = (sourceY + targetY) / 2 + bend * 0.75;
  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        interactionWidth={22}
        style={{
          stroke: data.color,
          strokeWidth: data.active ? 2.7 : 1.4,
          strokeDasharray: data.review ? "1 5" : data.optional && !data.flow ? "4 5" : undefined,
          opacity: data.opacity,
        }}
        className={
          data.flow ? "connection-flow" : data.optional ? "connection-optional" : undefined
        }
      />
      {data.tag && (
        <EdgeLabelRenderer>
          <button
            className={`edge-tag nodrag nopan ${data.conflict ? "conflict-tag" : ""}`}
            style={{
              transform: `translate(-50%, -50%) translate(${x}px, ${y}px)`,
              "--edge-color": data.color,
            }}
            aria-label={`Open ${data.tag} relationship`}
            onClick={data.open}
          >
            {data.tag}
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

const nodeTypes = { form: FormNode, stage: StageNode };
const edgeTypes = { relation: RelationshipEdge };

function FitContents({ layoutKey }) {
  const { fitView } = useReactFlow();
  useEffect(() => {
    const id = setTimeout(() => {
      fitView({
        padding: "40px",
        maxZoom: 1.12,
        duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 260,
      });
    }, 65);
    return () => clearTimeout(id);
  }, [layoutKey, fitView]);
  return null;
}

export default function FlowMap({
  view,
  selected,
  focus,
  filter,
  purpose,
  hoverPort,
  chosenPort,
  setHoverPort,
  openPort,
  steps,
  onOpen,
  onSelect,
  matches,
  onReturn,
  mobile,
  layoutSignature = "",
}) {
  const { edges, forms, stages } = useFormsCatalog();
  const pair = view === "pair" && selected;
  const surface = useRef(null);
  const clearTimer = useRef(null);
  useEffect(() => () => clearTimeout(clearTimer.current), []);
  // Clearing waits briefly so a pointer crossing a handle, edge or gap
  // between cards does not flash every highlight off and back on.
  const hover = useCallback(
    (value) => {
      clearTimeout(clearTimer.current);
      if (value) setHoverPort((previous) => (previous === value ? previous : value));
      else clearTimer.current = setTimeout(() => setHoverPort(null), 90);
    },
    [setHoverPort],
  );
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const node = surface.current;
    const resize = new ResizeObserver(() => {
      setCompact(node.clientWidth < 565);
    });
    resize.observe(node);
    return () => resize.disconnect();
  }, []);
  const layout = useMemo(() => {
    if (pair) {
      const codes = [selected.source, selected.target];
      const set = edges.filter(
        (edge) => codes.includes(edge.source) && codes.includes(edge.target),
      );
      const rowDistance = 139 + portsFor(codes[0], set).length * 51;
      const positions = Object.fromEntries(
        codes.map((code, i) => [
          code,
          compact ? { x: 0, y: i * rowDistance } : { x: i * 535, y: 62 },
        ]),
      );
      return { positions, list: set };
    }
    if (view === "form" && focus) {
      const list = edges.filter(
        (edge) =>
          connects(edge, focus) &&
          (!chosenPort || edge.fromKey === chosenPort || edge.toKey === chosenPort),
      );
      const upstream = [
        ...new Set(list.filter((edge) => edge.target === focus).map((edge) => edge.source)),
      ];
      const downstream = [
        ...new Set(list.filter((edge) => edge.source === focus).map((edge) => edge.target)),
      ].filter((code) => !upstream.includes(code));
      const rows = (codes, x) => {
        let y = 0;
        return codes.map((code) => {
          const pos = [code, { x, y }];
          y += 129 + portsFor(code, list).length * 43;
          return pos;
        });
      };
      const positionRows = [...rows(upstream, 0), ...rows(downstream, 1060)];
      const midpoint = Math.max(0, ...positionRows.map(([, position]) => position.y)) / 2;
      return {
        positions: Object.fromEntries([[focus, { x: 530, y: midpoint }], ...positionRows]),
        list,
      };
    }
    const positions = {};
    stages.forEach(([label, codes], i) => {
      const ordered = [...codes].sort((a, b) =>
        compareSteps(steps[a] || forms[a].step || a, steps[b] || forms[b].step || b),
      );
      ordered.forEach((code, j) => {
        positions[code] = { x: i * 352, y: j * 116 + 83 };
      });
    });
    return { positions, list: edges };
  }, [pair, selected, view, focus, chosenPort, steps, compact, edges, forms, stages]);

  const isHovered = (edge) =>
    hoverPort?.startsWith("form:")
      ? connects(edge, hoverPort.slice(5))
      : hoverPort === edge.fromKey || hoverPort === edge.toKey;
  const active = hoverPort ? layout.list.filter(isHovered) : selected ? [selected] : [];
  const nodes = Object.entries(layout.positions).map(([id, position]) => {
    const relevant = active.some(
      (edge) => connects(edge, id) && matchesFilters(edge, filter, purpose),
    );
    const portColors = {};
    for (const edge of layout.list) {
      if (!connects(edge, id) || !matchesFilters(edge, filter, purpose)) continue;
      const token = edge.source === id ? edge.fromKey : edge.toKey;
      portColors[token] = functions[edge.function].color;
    }
    for (const edge of active) {
      if (!connects(edge, id)) continue;
      portColors[edge.source === id ? edge.fromKey : edge.toKey] = functions[edge.function].color;
    }
    return {
      id,
      position,
      type: "form",
      draggable: false,
      data: {
        ...forms[id],
        step: steps[id] || forms[id].step,
        ports: view === "overview" ? [] : portsFor(id, layout.list),
        isActive: relevant || id === focus,
        dim: (hoverPort && !relevant) || (matches && !matches.includes(id)),
        activePorts: active.flatMap((edge) => [edge.fromKey, edge.toKey]),
        portColors,
        onOpen,
        // eslint-disable-next-line react-hooks/refs -- React Flow calls this through pointer handlers.
        onHoverPort: hover,
        onPort: openPort,
      },
    };
  });
  if (view === "overview") {
    stages.forEach(([label], i) => {
      nodes.push({
        id: "stage-" + label,
        type: "stage",
        draggable: false,
        selectable: false,
        position: { x: i * 352, y: 0 },
        data: { label, optional: label.includes("optional") },
      });
    });
  }

  const graphEdges = [];
  const pairs = new Map();
  for (const edge of layout.list) {
    if (view === "overview" && !matchesFilters(edge, filter, purpose)) continue;
    if (view === "overview") {
      const key = [...[edge.source, edge.target].sort(), edge.function].join("|");
      const group = pairs.get(key) || [];
      group.push(edge);
      pairs.set(key, group);
    } else {
      graphEdges.push([edge]);
    }
  }
  if (view === "overview") graphEdges.push(...pairs.values());

  const flowEdges = graphEdges.map((group, i) => {
    const edge = group.find((item) => item.kind === "conflict") || group[0];
    const meta = kinds[edge.kind];
    const functionColor = functions[edge.function].color;
    const active = Boolean(hoverPort ? group.some(isHovered) : edge.id === selected?.id);
    const filtered = group.every((item) => !matchesFilters(item, filter, purpose));
    const context = !active && (Boolean(hoverPort) || filtered || view === "overview");
    const directed = ["gate", "handoff", "reference"].includes(edge.kind);
    const directional = ["gate", "handoff"].includes(edge.kind);
    const showTag =
      active && (!hoverPort?.startsWith("form:") || edge.id === selected?.id || group.length > 1);
    const tag =
      view === "overview"
        ? showTag && group.length > 1
          ? `${group.length} relationships`
          : null
        : showTag
          ? meta.short
          : null;
    const optional =
      forms[edge.target].group.includes("optional") ||
      forms[edge.source].group.includes("optional");
    const sourceX = layout.positions[edge.source].x;
    const targetX = layout.positions[edge.target].x;
    const sourceSide = sourceX <= targetX ? Position.Right : Position.Left;
    const targetSide = sourceX < targetX ? Position.Left : Position.Right;
    const sourceAnchor = view === "overview" ? "document" : edge.fromKey;
    const targetAnchor = view === "overview" ? "document" : edge.toKey;
    return {
      id: edge.id,
      type: "relation",
      source: edge.source,
      target: edge.target,
      sourceHandle: `${sourceAnchor}-${sourceSide}-source`,
      targetHandle: `${targetAnchor}-${targetSide}-target`,
      markerEnd:
        directed && !filtered
          ? { type: MarkerType.ArrowClosed, color: functionColor, width: 15, height: 15 }
          : undefined,
      ariaLabel: `${edge.source} ${edge.fromLabel} to ${edge.target} ${edge.toLabel}`,
      data: {
        compact,
        color: functionColor,
        opacity: filtered ? 0.12 : context ? 0.29 : active ? 1 : 0.61,
        active,
        optional,
        flow: directional && active && !filtered,
        tag,
        conflict: edge.kind === "conflict",
        review: edge.kind === "review",
        open: () => onSelect(edge),
        bend: graphEdges.length > 1 && view === "pair" && active ? (i % 2 ? -20 : 20) : 0,
      },
    };
  });

  return (
    <div
      ref={surface}
      className={`map-surface ${pair && compact ? "compact-pair" : ""}`}
      aria-label="Document relationship graph"
    >
      <ReactFlow
        nodes={nodes}
        edges={flowEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        className="dark"
        fitView
        fitViewOptions={{ maxZoom: 1.12, padding: "40px" }}
        minZoom={0.09}
        maxZoom={2}
        zoomOnScroll={!mobile}
        preventScrolling={!mobile}
        zoomOnDoubleClick={!mobile}
        nodesConnectable={false}
        nodesDraggable={false}
        edgesReconnectable={false}
        onEdgeClick={(_, edge) => onSelect(edges.find((item) => item.id === edge.id))}
        onPaneClick={() => setHoverPort(null)}
        deleteKeyCode={null}
      >
        <Background color="#354460" gap={25} size={1.3} />
        <Controls showInteractive={false} position="bottom-left" />
        <FitContents
          layoutKey={`${view}-${view === "pair" ? selected?.source + selected?.target : focus}-${chosenPort || ""}-${compact}-${layoutSignature}`}
        />
      </ReactFlow>
      {!mobile && view !== "overview" && (
        <button className="back-map quiet-button" onClick={onReturn}>
          Show all forms
        </button>
      )}
    </div>
  );
}
