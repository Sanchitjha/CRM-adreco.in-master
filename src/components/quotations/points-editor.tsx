"use client";

import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { Heading, Plus, RotateCcw, Trash2 } from "lucide-react";
import { pointNumbers, pointRows, pointsText, rowNames, type PointRow } from "@/lib/quotation-points";

/**
 * The points of a quotation (its terms and conditions) as a list that can be changed row by row. A row is a point, which
 * is numbered, or a heading such as "Payment", which is not: the points under a heading are numbered from 1 again. Each
 * row is edited where it stands, turned into a heading or back into a point with its own button, removed with another,
 * and new ones are added at the end. A new quotation starts with the company's standard points. The list travels to the
 * server as one hidden field, one row to a line, a heading written "# Payment" (see lib/quotation-points).
 *
 * The same list is used under Settings for the company's standard points (kind "standard").
 */
export function PointsEditor({
  rows,
  onChange,
  standard = [],
  isNew = false,
  fieldName = "terms",
  kind = "quotation",
}: {
  rows: PointRow[];
  onChange: (rows: PointRow[]) => void;
  /** The company's standard points, which a new quotation starts with and which can be put back. */
  standard?: PointRow[];
  /** A new quotation, as opposed to a saved one being changed. */
  isNew?: boolean;
  /** The name the list goes under when the form is sent. */
  fieldName?: string;
  /** "standard" is the company's list under Settings; "quotation" is the list on one quotation. */
  kind?: "quotation" | "standard";
}) {
  // After a row is added, the cursor goes to its box.
  const focusIndex = useRef<number | null>(null);
  useEffect(() => {
    if (focusIndex.current === null) return;
    document.getElementById(`point-${focusIndex.current}`)?.focus();
    focusIndex.current = null;
  });

  const differsFromStandard = standard.length > 0 && pointsText(rows) !== pointsText(standard);

  // The number of each point, and what each row is called ("Point 2 under Payment", "Heading 1") so that its boxes and
  // buttons can be told apart.
  const numbers = pointNumbers(rows);
  const names = rowNames(rows);

  function change(index: number, text: string) {
    // A row is one line; the Enter key starts the next point instead (see below).
    onChange(rows.map((row, i) => (i === index ? { ...row, text: text.replace(/\r?\n/g, " ") } : row)));
  }
  function remove(index: number) {
    onChange(rows.filter((_, i) => i !== index));
  }
  function toggleHeading(index: number) {
    onChange(rows.map((row, i) => (i === index ? { ...row, heading: !row.heading } : row)));
  }
  /** A new empty point below a row; below a heading it is the first point of that heading. */
  function addPointAfter(index: number) {
    focusIndex.current = index + 1;
    onChange([...rows.slice(0, index + 1), { heading: false, text: "" }, ...rows.slice(index + 1)]);
  }
  function addAtEnd(heading: boolean) {
    focusIndex.current = rows.length;
    onChange([...rows, { heading, text: "" }]);
  }
  function keyDown(index: number, event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    addPointAfter(index);
  }
  /** Several lines pasted into a row become several rows (a line written "# Payment" becomes a heading). */
  function paste(index: number, event: ClipboardEvent<HTMLTextAreaElement>) {
    const text = event.clipboardData.getData("text");
    if (!/\r?\n/.test(text.trim())) return;
    event.preventDefault();
    const pasted = pointRows(text);
    if (pasted.length === 0) return;
    const keepCurrent = rows[index].text.trim() !== "";
    onChange([...rows.slice(0, index), ...(keepCurrent ? [rows[index]] : []), ...pasted, ...rows.slice(index + 1)]);
  }
  function resetToStandard() {
    if (window.confirm("Replace the points below with the standard points?")) onChange(standard.map((row) => ({ ...row })));
  }

  const intro =
    kind === "standard"
      ? "Whoever makes a quotation starts with these and can remove or change any of them for that quotation. Changing them here does not change quotations that already exist."
      : "The terms and conditions printed on this quotation. Change any point, remove the ones that do not apply, or add your own.";

  return (
    <section>
      <input type="hidden" name={fieldName} value={pointsText(rows)} />

      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div>
          {kind === "quotation" && <h3 className="text-sm font-semibold text-slate-900">Points</h3>}
          <p className="text-xs text-slate-500">
            {intro} A heading, such as Payment, is not numbered; the points under it are.
          </p>
        </div>
        {differsFromStandard && (
          <button type="button" onClick={resetToStandard} className="btn btn-ghost btn-sm">
            <RotateCcw className="size-3.5" />
            Reset to the standard points
          </button>
        )}
      </div>

      {rows.length > 0 && (
        <ol className="space-y-2">
          {rows.map((row, i) => (
            <li key={i} className={`flex items-start gap-2 ${row.heading && i > 0 ? "pt-2" : ""} ${names[i].underHeading ? "pl-3 sm:pl-6" : ""}`}>
              <span className="mt-2 w-6 shrink-0 text-right text-sm tabular-nums text-slate-400">
                {row.heading ? <Heading className="ml-auto size-4 text-[var(--primary)]" aria-hidden="true" /> : `${numbers[i]}.`}
              </span>
              <textarea
                id={`point-${i}`}
                aria-label={names[i].box}
                // Browsers that cannot size a box to its text (field-sizing) still get room for a long point.
                rows={row.heading ? 1 : Math.min(8, Math.max(2, Math.ceil(row.text.length / 60)))}
                value={row.text}
                placeholder={row.heading ? "Heading, for example Payment" : undefined}
                onChange={(e) => change(i, e.target.value)}
                onKeyDown={(e) => keyDown(i, e)}
                onPaste={(e) => paste(i, e)}
                className={`textarea min-w-0 flex-1 py-1.5 [field-sizing:content] ${row.heading ? "min-h-0 resize-none bg-slate-50 font-semibold" : ""}`}
              />
              <button
                type="button"
                onClick={() => toggleHeading(i)}
                aria-label={names[i].toggle}
                title={row.heading ? "Show as a point" : "Make this a heading"}
                className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg transition pointer-coarse:size-11 ${
                  row.heading
                    ? "bg-[var(--primary-soft)] text-[var(--primary-hover)]"
                    : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                }`}
              >
                <Heading className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label={names[i].remove}
                title="Remove"
                className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 pointer-coarse:size-11"
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ol>
      )}

      {rows.length === 0 && (
        <p className="rounded-lg border border-dashed border-[var(--border)] px-4 py-3 text-sm text-slate-500">
          {kind === "standard"
            ? "There are no standard points yet. Add the first one below."
            : isNew && standard.length === 0
              ? "There are no standard points yet. An administrator can add them under Settings, Standard quotation points, and every new quotation will start with them. You can also add points here."
              : "No points on this quotation."}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => addAtEnd(false)} className="btn btn-secondary btn-sm">
          <Plus className="size-3.5" />
          Add a point
        </button>
        <button type="button" onClick={() => addAtEnd(true)} className="btn btn-secondary btn-sm">
          <Heading className="size-3.5" />
          Add a heading
        </button>
      </div>
    </section>
  );
}
