import { useFormsCatalog } from "../catalog-provider";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, GripVertical, X } from "lucide-react";
import { compareSteps, validStep } from "./model";

export default function StepEditor({ steps, onClose, onSave }) {
  const { forms, stages } = useFormsCatalog();
  const [group, setGroup] = useState(2);
  const [values, setValues] = useState(steps);
  const dragging = useRef(null);
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  const all = Object.keys(forms).filter((code) => forms[code].step);
  const number = (code) => values[code] ?? forms[code].step;
  const codes = [...stages[group][1]].sort((a, b) => compareSteps(number(a), number(b)));
  const previouslyAssigned = (code) => steps[code] ?? forms[code].step;
  const duplicates = all.filter((code) =>
    all.some(
      (other) =>
        other !== code &&
        number(code) === number(other) &&
        (previouslyAssigned(code) !== number(code) || previouslyAssigned(other) !== number(other)),
    ),
  );
  const sourceDuplicates = codes.filter((code) =>
    codes.some(
      (other) =>
        other !== code && number(code) === number(other) && forms[code].step === forms[other].step,
    ),
  );
  const invalid = all.filter((code) => !validStep(forms, code, number(code)));
  const changes = all.filter((code) => number(code) !== (steps[code] ?? forms[code].step));

  function reorder(code, target) {
    const before = codes.indexOf(code);
    if (before < 0 || target < 0 || target >= codes.length || before === target) return;
    const ordered = [...codes];
    ordered.splice(before, 1);
    ordered.splice(target, 0, code);
    setValues((previous) => ({
      ...previous,
      ...Object.fromEntries(ordered.map((item, index) => [item, number(codes[index])])),
    }));
  }

  return (
    <dialog className="modal" aria-labelledby="step-editor-title" ref={dialog} onCancel={onClose}>
      <div className="modal-header">
        <div>
          <h2 id="step-editor-title">Edit steps</h2>
          <p>Reorder within a stage or enter an unused step number.</p>
        </div>
        <button className="icon-button" aria-label="Close editor" onClick={onClose}>
          <X />
        </button>
      </div>
      <label className="input-label">
        Stage
        <select value={group} onChange={(e) => setGroup(Number(e.target.value))}>
          {stages.slice(0, 5).map(([label], i) => (
            <option key={label} value={i}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <div className="step-list">
        {codes.map((code, index) => (
          <div
            className="step-row"
            key={code}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              reorder(dragging.current, index);
            }}
          >
            <span
              className="drag-handle"
              draggable
              onDragStart={(event) => {
                dragging.current = code;
                event.dataTransfer.setData("text/plain", code);
              }}
              onDragEnd={() => {
                dragging.current = null;
              }}
              aria-hidden="true"
            >
              <GripVertical size={17} />
            </span>
            <span>
              <strong>{code}</strong>
              <small>{forms[code].name}</small>
            </span>
            <input
              aria-label={`${code} step`}
              inputMode={forms[code].step.startsWith("SD-") ? "text" : "decimal"}
              value={number(code)}
              aria-invalid={duplicates.includes(code) || invalid.includes(code)}
              onChange={(e) => setValues({ ...values, [code]: e.target.value })}
            />
            <button
              className="icon-button"
              disabled={index === 0}
              aria-label={`Move ${code} up`}
              onClick={() => reorder(code, index - 1)}
            >
              <ChevronUp size={15} />
            </button>
            <button
              className="icon-button"
              disabled={index === codes.length - 1}
              aria-label={`Move ${code} down`}
              onClick={() => reorder(code, index + 1)}
            >
              <ChevronDown size={15} />
            </button>
          </div>
        ))}
      </div>
      <div className="step-preview" aria-live="polite">
        {sourceDuplicates.length > 0 && (
          <p className="subtle">
            Source steps to confirm:{" "}
            {sourceDuplicates.map((code) => `${code} ${number(code)}`).join(", ")}.
          </p>
        )}
        {duplicates.length > 0 && (
          <p className="error">
            Duplicate steps: {duplicates.map((code) => `${code} ${number(code)}`).join(", ")}.
          </p>
        )}
        {invalid.length > 0 && (
          <p className="error">
            Use a valid number in each form’s existing stage: {invalid.join(", ")}.
          </p>
        )}
        {changes.length > 0 && (
          <p>
            {changes
              .map((code) => `${code} ${steps[code] || forms[code].step} → ${number(code)}`)
              .join(" · ")}
          </p>
        )}
        <small>
          Updates this workspace. Linked sections stay attached to their form and section IDs.
        </small>
      </div>
      <div className="modal-actions">
        <button className="quiet-button" onClick={onClose}>
          Cancel
        </button>
        <button
          className="primary-button"
          disabled={!changes.length || duplicates.length > 0 || invalid.length > 0}
          onClick={() =>
            onSave(
              values,
              changes.map((code) => ({
                code,
                before: steps[code] || forms[code].step,
                after: number(code),
              })),
            )
          }
        >
          Save step changes
        </button>
      </div>
    </dialog>
  );
}
