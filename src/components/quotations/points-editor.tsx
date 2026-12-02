"use client";

import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { joinPoints, splitPoints } from "@/lib/quotation-points";

/**
 * The points of a quotation (its terms and conditions) as a list that can be changed point by point: each one is edited
 * where it stands, removed with its own button, and new ones are added at the end. A new quotation starts with the
 * company's standard points. The points travel to the server as one hidden field, one point to a line.
 */
export function PointsEditor({
  points,
  onChange,
  standard,
  isNew,
}: {
  points: string[];
  onChange: (points: string[]) => void;
  /** The company's standard points, which a new quotation starts with and which can be put back. */
  standard: string[];
  /** A new quotation, as opposed to a saved one being changed. */
  isNew: boolean;
}) {
  // After a point is added, the cursor goes to its box.
  const focusIndex = useRef<number | null>(null);
  useEffect(() => {
    if (focusIndex.current === null) return;
    document.getElementById(`point-${focusIndex.current}`)?.focus();
    focusIndex.current = null;
  });

  const differsFromStandard = standard.length > 0 && joinPoints(points) !== joinPoints(standard);

  function change(index: number, text: string) {
    // A point is one line; the Enter key starts the next point instead (see below).
    onChange(points.map((p, i) => (i === index ? text.replace(/\r?\n/g, " ") : p)));
  }
  function remove(index: number) {
    onChange(points.filter((_, i) => i !== index));
  }
  function addAfter(index: number) {
    focusIndex.current = index + 1;
    onChange([...points.slice(0, index + 1), "", ...points.slice(index + 1)]);
  }
  function keyDown(index: number, event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    addAfter(index);
  }
  /** Several lines pasted into a point become several points. */
  function paste(index: number, event: ClipboardEvent<HTMLTextAreaElement>) {
    const text = event.clipboardData.getData("text");
    if (!/\r?\n/.test(text.trim())) return;
    event.preventDefault();
    const pasted = splitPoints(text);
    if (pasted.length === 0) return;
    const keepCurrent = points[index].trim() !== "";
    onChange([...points.slice(0, index), ...(keepCurrent ? [points[index]] : []), ...pasted, ...points.slice(index + 1)]);
  }
  function resetToStandard() {
    if (window.confirm("Replace the points below with the standard points?")) onChange([...standard]);
  }

  return (
    <section>
      <input type="hidden" name="terms" value={joinPoints(points)} />

      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Points</h3>
          <p className="text-xs text-slate-500">
            The terms and conditions printed on this quotation. Change any point, remove the ones that do not apply, or add your own.
          </p>
        </div>
        {differsFromStandard && (
          <button type="button" onClick={resetToStandard} className="btn btn-ghost btn-sm">
            <RotateCcw className="size-3.5" />
            Reset to the standard points
          </button>
        )}
      </div>

      {points.length > 0 && (
        <ol className="space-y-2">
          {points.map((point, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="mt-2 w-6 shrink-0 text-right text-sm tabular-nums text-slate-400">{i + 1}.</span>
              <textarea
                id={`point-${i}`}
                aria-label={`Point ${i + 1}`}
                // Browsers that cannot size a box to its text (field-sizing) still get room for a long point.
                rows={Math.min(8, Math.max(2, Math.ceil(point.length / 60)))}
                value={point}
                onChange={(e) => change(i, e.target.value)}
                onKeyDown={(e) => keyDown(i, e)}
                onPaste={(e) => paste(i, e)}
                className="textarea min-w-0 flex-1 py-1.5 [field-sizing:content]"
              />
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label={`Remove point ${i + 1}`}
                className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 pointer-coarse:size-11"
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ol>
      )}

      {points.length === 0 && (
        <p className="rounded-lg border border-dashed border-[var(--border)] px-4 py-3 text-sm text-slate-500">
          {isNew && standard.length === 0
            ? "There are no standard points yet. An administrator can add them under Settings, Standard quotation points, and every new quotation will start with them. You can also add points here."
            : "No points on this quotation."}
        </p>
      )}

      <div className="mt-3">
        <button
          type="button"
          onClick={() => {
            focusIndex.current = points.length;
            onChange([...points, ""]);
          }}
          className="btn btn-secondary btn-sm"
        >
          <Plus className="size-3.5" />
          Add a point
        </button>
      </div>
    </section>
  );
}
