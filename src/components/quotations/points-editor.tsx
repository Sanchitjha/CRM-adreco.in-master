"use client";

import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { Heading, Plus, RotateCcw, Trash2 } from "lucide-react";
import { joinPoints, pointNumbers, splitPoints, startsHeading, withoutHeadingMark, type PointEntry } from "@/lib/quotation-points";

/**
 * The points of a quotation (its terms and conditions) as a list that can be changed point by point: each one is edited
 * where it stands, removed with its own button, and new ones are added at the end. A heading, such as "Payment", groups
 * the points under it: it is not numbered, and the numbering starts again at 1 below it. Any row can be turned into a
 * heading and back. A new quotation starts with the company's standard points. The list travels to the server as one
 * hidden field, one entry to a line, a heading with "# " in front of it.
 */
export function PointsEditor({
  points,
  onChange,
  standard,
  isNew,
}: {
  points: PointEntry[];
  onChange: (points: PointEntry[]) => void;
  /** The company's standard points, which a new quotation starts with and which can be put back. */
  standard: PointEntry[];
  /** A new quotation, as opposed to a saved one being changed. */
  isNew: boolean;
}) {
  // After a row is added, the cursor goes to its box.
  const focusIndex = useRef<number | null>(null);
  useEffect(() => {
    if (focusIndex.current === null) return;
    document.getElementById(`point-${focusIndex.current}`)?.focus();
    focusIndex.current = null;
  });

  const differsFromStandard = standard.length > 0 && joinPoints(points) !== joinPoints(standard);
  const numbers = pointNumbers(points);

  function change(index: number, text: string) {
    // A row is one line; the Enter key starts the next point instead (see below).
    let line = text.replace(/\r?\n/g, " ");
    let heading = points[index].heading;
    // Typing "# " at the start of a point makes it a heading, as in a plain-text list.
    if (!heading && startsHeading(line)) {
      heading = true;
      line = withoutHeadingMark(line);
    }
    onChange(points.map((p, i) => (i === index ? { heading, text: line } : p)));
  }
  function toggleHeading(index: number) {
    focusIndex.current = index;
    onChange(points.map((p, i) => (i === index ? { ...p, heading: !p.heading } : p)));
  }
  function remove(index: number) {
    onChange(points.filter((_, i) => i !== index));
  }
  function addAfter(index: number) {
    focusIndex.current = index + 1;
    onChange([...points.slice(0, index + 1), { heading: false, text: "" }, ...points.slice(index + 1)]);
  }
  function append(heading: boolean) {
    focusIndex.current = points.length;
    onChange([...points, { heading, text: "" }]);
  }
  function keyDown(index: number, event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    addAfter(index);
  }
  /** Several lines pasted into a row become several rows; a line that starts with "# " is a heading. */
  function paste(index: number, event: ClipboardEvent<HTMLTextAreaElement>) {
    const text = event.clipboardData.getData("text");
    if (!/\r?\n/.test(text.trim())) return;
    event.preventDefault();
    const pasted = splitPoints(text);
    if (pasted.length === 0) return;
    const keepCurrent = points[index].text.trim() !== "";
    onChange([...points.slice(0, index), ...(keepCurrent ? [points[index]] : []), ...pasted, ...points.slice(index + 1)]);
  }
  function resetToStandard() {
    if (window.confirm("Replace the points below with the standard points?")) onChange(standard.map((p) => ({ ...p })));
  }

  return (
    <section>
      <input type="hidden" name="terms" value={joinPoints(points)} />

      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Points</h3>
          <p className="text-xs text-slate-500">
            The terms and conditions printed on this quotation. Change any point, remove the ones that do not apply, or add your own.
            To group points under a title such as Payment, add a heading: it is not numbered, and the points below it are numbered
            from 1.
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
          {points.map((point, i) => {
            const number = numbers[i];
            return (
              <li key={i} className={`flex items-start gap-2 ${point.heading && i > 0 ? "pt-2" : ""}`}>
                {point.heading ? (
                  <span className="mt-2 flex w-6 shrink-0 justify-end text-slate-400" aria-hidden>
                    <Heading className="size-4" />
                  </span>
                ) : (
                  <span className="mt-2 w-6 shrink-0 text-right text-sm tabular-nums text-slate-400">{number}.</span>
                )}
                <textarea
                  id={`point-${i}`}
                  aria-label={point.heading ? `Heading ${i + 1}` : `Point ${number}`}
                  placeholder={point.heading ? "Heading, for example Payment" : undefined}
                  // Browsers that cannot size a box to its text (field-sizing) still get room for a long point.
                  rows={point.heading ? 1 : Math.min(8, Math.max(2, Math.ceil(point.text.length / 60)))}
                  value={point.text}
                  onChange={(e) => change(i, e.target.value)}
                  onKeyDown={(e) => keyDown(i, e)}
                  onPaste={(e) => paste(i, e)}
                  className={`textarea min-w-0 flex-1 py-1.5 [field-sizing:content] ${point.heading ? "bg-slate-50 font-semibold" : ""}`}
                />
                <button
                  type="button"
                  onClick={() => toggleHeading(i)}
                  aria-label={point.heading ? `Make heading ${i + 1} a point` : `Make point ${number} a heading`}
                  aria-pressed={point.heading}
                  title={point.heading ? "Make this a point" : "Make this a heading"}
                  className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg transition pointer-coarse:size-11 ${
                    point.heading ? "bg-slate-200 text-slate-700 hover:bg-slate-300" : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  }`}
                >
                  <Heading className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => remove(i)}
                  aria-label={point.heading ? `Remove heading ${i + 1}` : `Remove point ${number}`}
                  className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 pointer-coarse:size-11"
                >
                  <Trash2 className="size-4" />
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {points.length === 0 && (
        <p className="rounded-lg border border-dashed border-[var(--border)] px-4 py-3 text-sm text-slate-500">
          {isNew && standard.length === 0
            ? "There are no standard points yet. An administrator can add them under Settings, Standard quotation points, and every new quotation will start with them. You can also add points here."
            : "No points on this quotation."}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => append(false)} className="btn btn-secondary btn-sm">
          <Plus className="size-3.5" />
          Add a point
        </button>
        <button type="button" onClick={() => append(true)} className="btn btn-secondary btn-sm">
          <Heading className="size-3.5" />
          Add a heading
        </button>
      </div>
    </section>
  );
}
