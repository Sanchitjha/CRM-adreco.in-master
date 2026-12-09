"use client";

import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent, type MouseEvent } from "react";
import { CircleCheck, Heading, Plus, RotateCcw, Save, Sparkles, Trash2, TriangleAlert, X } from "lucide-react";
import { boldLinesFromHtml } from "@/lib/paste-bold";
import { pointCounts, pointNumbers, pointsText, rowNames, rowsFromPastedText, type PointRow } from "@/lib/quotation-points";

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** A ready-made list the person can load into the box instead of typing one (see lib/starter-points). */
export type SuggestedPoints = {
  /** What the button says. */
  label: string;
  /** The rows it loads, built when the button is pressed (it is given that button, so that it can read the form around it as it stands then). */
  rows: (button: HTMLElement) => PointRow[];
  /** What the person is told once they are loaded: to read them, change what differs, and save. */
  note: string;
};

/**
 * The points of a quotation (its terms and conditions) as a list that can be changed row by row. A row is a point, which
 * is numbered, or a heading such as "Payment", which is not: the points under a heading are numbered from 1 again. Each
 * row is edited where it stands, turned into a heading or back into a point with its own button, removed with another,
 * and new ones are added at the end. A new quotation starts with the company's standard points. The list travels to the
 * server as one hidden field, one row to a line, a heading written "# Payment" (see lib/quotation-points).
 *
 * Several lines pasted from a document become rows, with the headings picked out (see rowsFromPastedText).
 *
 * The same list is used under Settings for the company's standard points (kind "standard") and on a product's page for
 * the points that machine brings to a quotation (kind "product").
 */
export function PointsEditor({
  rows,
  onChange,
  standard = [],
  isNew = false,
  fieldName = "terms",
  kind = "quotation",
  title = "Points",
  onSaveStandard,
  suggested,
}: {
  rows: PointRow[];
  onChange: (rows: PointRow[]) => void;
  /** The company's standard points, which a new quotation starts with and which can be put back. */
  standard?: PointRow[];
  /** A new quotation, as opposed to a saved one being changed. */
  isNew?: boolean;
  /** The name the list goes under when the form is sent. */
  fieldName?: string;
  /** "standard" is the company's list under Settings, "quotation" the list on one quotation, "product" a machine's own points. */
  kind?: "quotation" | "standard" | "product";
  /** The heading above the list (not shown for "standard", whose card has its own). */
  title?: string;
  /**
   * Given only to someone who may change the company's standard points: it adds a button that saves the list as shown as
   * the standard points, so the points typed or pasted once into a quotation are there at the start of every new one.
   */
  onSaveStandard?: (rows: PointRow[]) => Promise<{ error?: string; message?: string }>;
  /** A ready-made list the person can start from. It is only put in the box, never saved: the person reads it, changes it and saves. */
  suggested?: SuggestedPoints;
}) {
  // What the last paste made of the lines, so that the person can see how they were sorted.
  const [pasteNote, setPasteNote] = useState<string | null>(null);
  // Saving the list as the standard points: whether it is going on, how it ended, and what was saved last.
  const [saving, setSaving] = useState(false);
  const [saveNote, setSaveNote] = useState<{ error?: string; message?: string } | null>(null);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  // After a row is added, the cursor goes to its box.
  const focusIndex = useRef<number | null>(null);
  useEffect(() => {
    if (focusIndex.current === null) return;
    document.getElementById(`point-${focusIndex.current}`)?.focus();
    focusIndex.current = null;
  });

  const differsFromStandard = standard.length > 0 && pointsText(rows) !== pointsText(standard);
  // The button that makes the list the standard is there when the list has something that is not the standard already.
  const listText = pointsText(rows);
  const canSaveAsStandard =
    onSaveStandard !== undefined && listText !== "" && listText !== pointsText(standard) && listText !== lastSaved;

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
  /**
   * Several lines pasted into a row become several rows, with the headings picked out: a title line, a line ending in a
   * colon, a line in capitals, a bold line (when the document's formatting came with it) or a line written "# Payment".
   */
  function paste(index: number, event: ClipboardEvent<HTMLTextAreaElement>) {
    const text = event.clipboardData.getData("text");
    if (!/\r?\n/.test(text.trim())) return;
    event.preventDefault();
    const html = event.clipboardData.getData("text/html");
    const pasted = rowsFromPastedText(text, html ? boldLinesFromHtml(html) : undefined);
    if (pasted.rows.length === 0) return;
    const keepCurrent = rows[index].text.trim() !== "";
    onChange([...rows.slice(0, index), ...(keepCurrent ? [rows[index]] : []), ...pasted.rows, ...rows.slice(index + 1)]);
    setPasteNote(
      `Pasted ${count(pasted.rows.length, "line")}: ${count(pasted.headings, "heading")} and ${count(pasted.points, "point")}. A line on the wrong side? Press its H button to turn it into a heading or back into a point.`,
    );
  }
  function resetToStandard() {
    if (window.confirm("Replace the points below with the standard points?")) onChange(standard.map((row) => ({ ...row })));
  }
  /** Puts the suggested list in the box, after asking when there is something in it, and says what to do with it. */
  function loadSuggested(event: MouseEvent<HTMLButtonElement>) {
    if (!suggested) return;
    if (rows.some((row) => row.text.trim() !== "") && !window.confirm("Replace the points below with the suggested points?")) return;
    const loaded = suggested.rows(event.currentTarget);
    const { points, headings } = pointCounts(loaded);
    onChange(loaded);
    setPasteNote(`Loaded ${count(headings, "heading")} and ${count(points, "point")}. ${suggested.note}`);
  }
  /** Makes the list as it stands the company's standard points, after asking, since it replaces the ones there are. */
  async function saveAsStandard() {
    if (!onSaveStandard) return;
    const sure = window.confirm(
      standard.length > 0
        ? "Replace the company's standard points with the points below? Every new quotation will start with them. Quotations that already exist are not changed."
        : "Save the points below as the company's standard points? Every new quotation will start with them. Quotations that already exist are not changed.",
    );
    if (!sure) return;
    setSaving(true);
    setSaveNote(null);
    try {
      const result = await onSaveStandard(rows);
      setSaveNote(result);
      if (!result.error) setLastSaved(pointsText(rows));
    } catch {
      setSaveNote({ error: "The points could not be saved. Check the connection and try again." });
    } finally {
      setSaving(false);
    }
  }

  const intro =
    kind === "standard"
      ? "Whoever makes a quotation starts with these and can remove or change any of them for that quotation. Changing them here does not change quotations that already exist."
      : kind === "product"
        ? "These points are added to a quotation when this machine is put on it, and can be changed or removed there."
        : "The terms and conditions printed on this quotation. Change any point, remove the ones that do not apply, or add your own.";

  return (
    <section id={kind === "quotation" ? "quotation-points" : undefined} className="scroll-mt-20">
      <input type="hidden" name={fieldName} value={pointsText(rows)} />

      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div>
          {kind !== "standard" && <h3 className="text-sm font-semibold text-slate-900">{title}</h3>}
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
            ? `There are no standard points yet. Add the first one below, or paste the whole list from your document${suggested ? `, or press ${suggested.label} to start from Adreco's standard terms` : ""}.`
            : kind === "product"
              ? `No points for this machine yet. Add them below, or paste them from your document${suggested ? `, or press ${suggested.label}` : ""}.`
              : isNew && standard.length === 0
                ? onSaveStandard
                  ? suggested
                    ? `There are no standard points yet. Press ${suggested.label} to start from Adreco's standard terms, or add your own points below, or paste your whole document into a box. Then press Save these as the standard points: every new quotation will start with them.`
                    : "There are no standard points yet. Add your points below, or paste your whole document into a box, then press Save these as the standard points: every new quotation will start with them."
                  : "There are no standard points yet. An administrator can add them under Settings, Standard quotation points, or by pressing Save these as the standard points on a quotation, and every new quotation will start with them. You can also add points here."
                : "No points on this quotation."}
        </p>
      )}

      {pasteNote && (
        <p role="status" className="mt-3 flex items-start justify-between gap-2 rounded-lg bg-[var(--primary-soft)] px-3 py-2 text-xs text-slate-700">
          <span>{pasteNote}</span>
          <button
            type="button"
            onClick={() => setPasteNote(null)}
            aria-label="Dismiss this note"
            className="shrink-0 rounded p-0.5 text-slate-400 hover:text-slate-700"
          >
            <X className="size-3.5" />
          </button>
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
        {suggested && (
          <button type="button" onClick={loadSuggested} className="btn btn-secondary btn-sm">
            <Sparkles className="size-3.5" />
            {suggested.label}
          </button>
        )}
        {canSaveAsStandard && (
          <button type="button" onClick={saveAsStandard} disabled={saving} className="btn btn-secondary btn-sm">
            <Save className="size-3.5" />
            {saving ? "Saving…" : "Save these as the standard points"}
          </button>
        )}
      </div>
      {saveNote?.error && (
        <p role="alert" className="form-error mt-3 flex items-center gap-2">
          <TriangleAlert className="size-4 shrink-0" />
          {saveNote.error}
        </p>
      )}
      {!saveNote?.error && saveNote?.message && (
        <p role="status" className="mt-3 flex items-center gap-2 text-sm text-emerald-600">
          <CircleCheck className="size-4 shrink-0" />
          {saveNote.message}
        </p>
      )}
      <p className="mt-2 text-xs text-slate-400">
        You can paste a whole list from your document into a box: titles, lines ending in a colon and bold lines become
        headings, and every other line becomes a point.
      </p>
    </section>
  );
}
