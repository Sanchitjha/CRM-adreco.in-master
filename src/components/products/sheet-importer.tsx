"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Check, FileText, TriangleAlert, Upload } from "lucide-react";
import { createProductFromSheet } from "@/app/(dashboard)/products/import-actions";
import { uploadAttachment } from "@/components/attachments/upload-file";
import { pdfLines } from "@/components/products/pdf-lines";
import {
  draftFromSheet,
  draftProblems,
  knownCategory,
  matchingProducts,
  parseSpecSheet,
  patternModelCode,
  productInputFromDraft,
  type Draft,
  type KnownProduct,
} from "@/lib/spec-sheet-import";

/** How many sheets can be read at once. */
const MAX_FILES = 24;

/**
 * Where a sheet stands once the button is pressed: working on it; done (the machine is made, or was already there, and the
 * sheet is on it); to retry (the machine is made but the sheet did not go on); or failed (the machine could not be made).
 */
type Progress = {
  state: "working" | "done" | "retry" | "failed";
  message: string;
  productId?: string;
  /** The machine was made from this sheet (not one that was already in the catalog). */
  made?: boolean;
  /** The sheet is on its machine. */
  sheet?: boolean;
};

const isPdf = (file: File) => file.type === "application/pdf" || /\.pdf$/i.test(file.name);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** A labelled box. The label is also the box's accessible name. */
function Box({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export function SheetImporter({
  categories,
  products,
  storageReady,
}: {
  /** The company's product categories (Settings). */
  categories: string[];
  /** The machines already in the catalog, to spot a sheet whose machine is already there. */
  products: KnownProduct[];
  /** Whether file storage is set up on this server; without it the machines can be made but their sheets cannot be added. */
  storageReady: boolean;
}) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [progress, setProgress] = useState<Record<string, Progress>>({});
  /** Machines made during this visit, so that later sheets see them as already in the catalog. */
  const [created, setCreated] = useState<KnownProduct[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [reading, setReading] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const files = useRef(new Map<string, File>());
  const counter = useRef(0);
  const picker = useRef<HTMLInputElement>(null);

  const known = [...products, ...created];
  const busy = reading !== null || running;
  const active = drafts.filter((d) => d.action !== "skip");
  const waiting = active.filter((d) => progress[d.key]?.state !== "done");
  const problemsOf = (d: Draft) => draftProblems(d, drafts, known);
  const blocked = waiting.some((d) => problemsOf(d).length > 0);
  const toMake = waiting.filter((d) => d.action === "create").length;
  const finished = active.length > 0 && waiting.length === 0;
  /** Once the button has been pressed the cards say what happened to each sheet; the plan counts below would only confuse. */
  const started = Object.keys(progress).length > 0;

  function change(key: string, patch: Partial<Draft>) {
    setDrafts((all) => all.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  }

  async function readFiles(picked: File[]) {
    setNotes([]);
    const found: Draft[] = [];
    const problems: string[] = [];
    const room = Math.max(0, MAX_FILES - drafts.length);
    if (picked.length > room) problems.push(`Only ${MAX_FILES} sheets can be read at once, so ${picked.length - room} were left out.`);

    const taken = picked.slice(0, room);
    for (const [i, file] of taken.entries()) {
      if (!isPdf(file)) {
        problems.push(`${file.name} is not a PDF, so it was left out.`);
        continue;
      }
      if (drafts.some((d) => d.fileName === file.name && files.current.get(d.key)?.size === file.size)) {
        problems.push(`${file.name} is already in the list.`);
        continue;
      }
      setReading(`Reading ${i + 1} of ${taken.length}: ${file.name}`);
      try {
        const parsed = parseSpecSheet(await pdfLines(file), file.name);
        const draft = draftFromSheet(parsed, file.name, counter.current++);
        files.current.set(draft.key, file);
        found.push({ ...draft, category: knownCategory(parsed.category, categories) });
      } catch {
        problems.push(`${file.name} could not be read as a PDF, so it was left out.`);
      }
    }

    setReading(null);
    setNotes(problems);
    setDrafts((all) => [...all, ...found].sort((a, b) => (a.sizeKw ?? 1e9) - (b.sizeKw ?? 1e9) || a.fileName.localeCompare(b.fileName)));
    if (picker.current) picker.current.value = "";
  }

  /** Puts the pattern of the company's commercial codes (ARC/PW/C/37) on every new machine that has no code. */
  function fillPatternCodes() {
    setDrafts((all) =>
      all.map((d) => {
        if (d.action !== "create" || d.modelCode.trim() !== "") return d;
        return { ...d, modelCode: patternModelCode(d.category, d.sizeKw) ?? "" };
      }),
    );
  }
  const canFillPatterns = drafts.some(
    (d) => d.action === "create" && d.modelCode.trim() === "" && patternModelCode(d.category, d.sizeKw) !== null,
  );

  async function run() {
    setRunning(true);
    for (const d of drafts) {
      if (d.action === "skip" || progress[d.key]?.state === "done") continue;
      const file = files.current.get(d.key);
      // What was already recorded for this sheet (a machine made on an earlier try) is kept under the new state.
      const setState = (p: Progress) => setProgress((all) => ({ ...all, [d.key]: { ...all[d.key], ...p } }));
      setState({ state: "working", message: d.action === "create" ? "Making the machine…" : "Adding the sheet…" });

      let productId = d.attachToId;
      let name = known.find((p) => p.id === productId)?.name ?? d.name;
      let made = false;
      if (d.action === "create") {
        const result = await createProductFromSheet(productInputFromDraft(d)).catch(() => null);
        if (!result || !result.ok) {
          setState({ state: "failed", message: result ? result.error : "The machine could not be saved. Please try again." });
          continue;
        }
        made = true;
        productId = result.productId;
        name = result.name;
        const input = productInputFromDraft(d);
        setCreated((all) => [
          ...all,
          { id: productId, name, modelCode: input.modelCode, category: input.category, heatingCapacityKw: input.heatingCapacityKw, isSparePart: false },
        ]);
        // From here on the machine exists: pressing the button again only adds its sheet, and never makes it twice.
        change(d.key, { action: "attach", attachToId: productId });
      }

      if (!storageReady || !file) {
        setState({
          state: "done",
          productId,
          made,
          sheet: false,
          message: `${name} was made. Its sheet was not added because file storage is not set up on this server; add it from the machine's page.`,
        });
        continue;
      }
      try {
        await uploadAttachment("PRODUCT_SHEET", productId, file);
        setState({
          state: "done",
          productId,
          made,
          sheet: true,
          message: made ? `${name} was made and its sheet added.` : `The sheet was added to ${name}.`,
        });
      } catch (err) {
        setState({
          state: "retry",
          productId,
          made,
          message: `${name} was made, but its sheet was not added: ${err instanceof Error ? err.message : "the upload failed"}. Press the button again to retry, or add the sheet from the machine's page.`,
        });
      }
    }
    setRunning(false);
  }

  function startAgain() {
    files.current.clear();
    setDrafts([]);
    setProgress({});
    setNotes([]);
  }

  const results = Object.values(progress);
  const machinesMade = results.filter((p) => p.made).length;
  const sheetsAdded = results.filter((p) => p.sheet).length;

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[var(--border)] bg-white p-5">
        <p className="text-sm text-slate-600">
          Choose the specification sheets (PDF) of your machines, several at once. The CRM reads each sheet and fills in the machine:
          capacity, input power, COP, refrigerant, compressor, heat exchanger and operating range. You look the list over, change
          what is wrong, and then press the button: the machines are made and each sheet is put on its machine, so that it prints
          after every quotation the machine is on. Nothing is saved before that.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className={`btn btn-secondary ${busy ? "pointer-events-none opacity-60" : "cursor-pointer"}`}>
            <Upload className="size-4" />
            {drafts.length > 0 ? "Add more sheets" : "Choose the PDF sheets"}
            <input
              ref={picker}
              type="file"
              multiple
              accept="application/pdf,.pdf"
              aria-label="Specification sheets (PDF)"
              className="hidden"
              disabled={busy}
              onChange={(e) => {
                const picked = Array.from(e.target.files ?? []);
                if (picked.length > 0) void readFiles(picked);
              }}
            />
          </label>
          {reading && (
            <span role="status" className="text-sm text-slate-500">
              {reading}
            </span>
          )}
        </div>
        {!storageReady && (
          <p className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            File storage is not set up on this server, so the machines can be made but their sheets cannot be added. Add each
            sheet later from the machine&apos;s page.
          </p>
        )}
        {notes.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm text-amber-800" data-testid="import-notes">
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
      </div>

      {drafts.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600" data-testid="import-summary">
              {plural(drafts.length, "sheet", "sheets")} read.
              {!started &&
                ` ${drafts.filter((d) => d.action === "create").length} to make as new machines, ${drafts.filter((d) => d.action === "attach").length} to put on a machine that is already there, ${drafts.filter((d) => d.action === "skip").length} left out.`}
            </p>
            {canFillPatterns && (
              <button type="button" onClick={fillPatternCodes} disabled={busy} className="btn btn-secondary btn-sm">
                Use the code pattern ARC/PW/C/&lt;kW&gt; where the code is blank
              </button>
            )}
          </div>

          <ul className="space-y-4">
            {drafts.map((d) => {
              const state = progress[d.key];
              const locked = busy || state?.state === "done";
              const problems = state?.state === "done" ? [] : problemsOf(d);
              const matches = d.action === "create" ? matchingProducts(d, known) : [];
              const target = known.find((p) => p.id === d.attachToId);
              return (
                <li key={d.key} data-testid="draft" className="rounded-xl border border-[var(--border)] bg-white p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="flex min-w-0 items-center gap-2 text-sm font-medium text-slate-800">
                      <FileText className="size-4 shrink-0 text-slate-400" />
                      <span className="truncate" data-testid="draft-file">
                        {d.fileName}
                      </span>
                    </p>
                    <select
                      aria-label="What to do with this sheet"
                      value={d.action}
                      disabled={locked}
                      onChange={(e) => change(d.key, { action: e.target.value as Draft["action"] })}
                      className="select w-auto py-1.5 text-sm"
                    >
                      <option value="create">Make a new machine</option>
                      <option value="attach" disabled={!storageReady}>
                        Put the sheet on a machine already in the catalog
                      </option>
                      <option value="skip">Leave this sheet out</option>
                    </select>
                  </div>

                  {d.action === "create" && (
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <Box label="Name" wide>
                        <input className="input" value={d.name} disabled={locked} onChange={(e) => change(d.key, { name: e.target.value })} />
                      </Box>
                      <Box label="Model code">
                        <input
                          className="input"
                          value={d.modelCode}
                          disabled={locked}
                          placeholder="Required"
                          onChange={(e) => change(d.key, { modelCode: e.target.value })}
                        />
                      </Box>
                      <Box label="Category">
                        <select
                          aria-label="Category"
                          className="select"
                          value={d.category}
                          disabled={locked}
                          onChange={(e) => change(d.key, { category: e.target.value })}
                        >
                          <option value="">No category</option>
                          {categories.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </Box>
                      <Box label="Heating capacity (kW)">
                        <input className="input" inputMode="decimal" value={d.capacity} disabled={locked} onChange={(e) => change(d.key, { capacity: e.target.value })} />
                      </Box>
                      <Box label="Input power (kW)">
                        <input className="input" inputMode="decimal" value={d.input} disabled={locked} onChange={(e) => change(d.key, { input: e.target.value })} />
                      </Box>
                      <Box label="COP">
                        <input className="input" inputMode="decimal" value={d.cop} disabled={locked} onChange={(e) => change(d.key, { cop: e.target.value })} />
                      </Box>
                      <Box label="Operating range">
                        <input className="input" value={d.operatingRange} disabled={locked} onChange={(e) => change(d.key, { operatingRange: e.target.value })} />
                      </Box>
                      <Box label="Customer price (₹), if known">
                        <input className="input" inputMode="decimal" value={d.customerPrice} disabled={locked} placeholder="Optional" onChange={(e) => change(d.key, { customerPrice: e.target.value })} />
                      </Box>
                      <details className="sm:col-span-2 lg:col-span-4">
                        <summary className="cursor-pointer text-sm text-slate-500">More details from the sheet</summary>
                        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <Box label="Refrigerant">
                            <input className="input" value={d.refrigerant} disabled={locked} onChange={(e) => change(d.key, { refrigerant: e.target.value })} />
                          </Box>
                          <Box label="Compressor">
                            <input className="input" value={d.compressor} disabled={locked} onChange={(e) => change(d.key, { compressor: e.target.value })} />
                          </Box>
                          <Box label="Heat exchanger">
                            <input className="input" value={d.heatExchanger} disabled={locked} onChange={(e) => change(d.key, { heatExchanger: e.target.value })} />
                          </Box>
                          <Box label="Specification (every row of the sheet)" wide>
                            <textarea className="textarea" rows={10} value={d.specification} disabled={locked} onChange={(e) => change(d.key, { specification: e.target.value })} />
                          </Box>
                          <Box label="Description" wide>
                            <textarea className="textarea" rows={3} value={d.description} disabled={locked} onChange={(e) => change(d.key, { description: e.target.value })} />
                          </Box>
                        </div>
                      </details>
                    </div>
                  )}

                  {d.action === "attach" && (
                    <div className="mt-4 max-w-xl">
                      <Box label="The machine this sheet belongs to">
                        <select
                          aria-label="The machine this sheet belongs to"
                          className="select"
                          value={d.attachToId}
                          disabled={locked}
                          onChange={(e) => change(d.key, { attachToId: e.target.value })}
                        >
                          <option value="">Choose a machine…</option>
                          {known.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.modelCode})
                            </option>
                          ))}
                        </select>
                      </Box>
                      {target && state?.state !== "done" && (
                        <p className="mt-2 text-xs text-slate-500">
                          The sheet replaces the one {target.name} has, if it has one. The machine&apos;s own details are not changed.
                        </p>
                      )}
                    </div>
                  )}

                  {matches.length > 0 && (
                    <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-[var(--primary-soft)] px-3 py-2 text-sm text-slate-700" data-testid="match-note">
                      <span>
                        {matches.length === 1 ? "A machine like this is already in the catalog" : "Machines like this are already in the catalog"}:{" "}
                        {matches.map((m) => `${m.name} (${m.modelCode})`).join(", ")}.
                      </span>
                      {matches.length === 1 && (
                        <button
                          type="button"
                          disabled={locked || !storageReady}
                          onClick={() => change(d.key, { action: "attach", attachToId: matches[0].id })}
                          className="font-medium text-brand-700 underline underline-offset-2"
                        >
                          Put the sheet on it instead
                        </button>
                      )}
                    </p>
                  )}

                  {d.warnings.length > 0 && d.action !== "skip" && state?.state !== "done" && (
                    <ul className="mt-3 space-y-1 text-sm text-amber-800" data-testid="draft-warnings">
                      {d.warnings.map((w) => (
                        <li key={w} className="flex items-start gap-2">
                          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                          {w}
                        </li>
                      ))}
                    </ul>
                  )}
                  {problems.length > 0 && (
                    <ul className="mt-3 space-y-1 text-sm text-rose-700" data-testid="draft-problems">
                      {problems.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                  )}

                  {state && (
                    <p
                      role="status"
                      data-testid="draft-result"
                      className={`mt-3 flex flex-wrap items-center gap-2 text-sm ${
                        state.state === "done" ? "text-emerald-700" : state.state === "working" ? "text-slate-500" : "text-rose-700"
                      }`}
                    >
                      {state.state === "done" && <Check className="size-4" />}
                      {state.message}
                      {state.productId && (
                        <Link href={`/products/${state.productId}`} className="font-medium underline underline-offset-2">
                          Open the machine
                        </Link>
                      )}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-white p-4">
            {finished ? (
              <>
                <p className="text-sm font-medium text-emerald-700" data-testid="import-done">
                  Done: {plural(machinesMade, "machine", "machines")} made, {plural(sheetsAdded, "sheet", "sheets")} added to machines.
                </p>
                <Link href="/products" className="btn btn-primary">
                  Go to the product catalog
                </Link>
                <button type="button" onClick={startAgain} className="btn btn-secondary">
                  Read more sheets
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => void run()} disabled={busy || blocked || waiting.length === 0} className="btn btn-primary">
                  {running
                    ? "Working…"
                    : toMake > 0
                      ? `Make ${plural(toMake, "machine", "machines")} and add the sheets`
                      : `Add ${plural(waiting.length, "sheet", "sheets")}`}
                </button>
                <span className="text-sm text-slate-500">
                  {blocked
                    ? "Fix what is marked in red first."
                    : waiting.length === 0
                      ? "Nothing is left to do: every sheet is left out."
                      : "Nothing is saved until you press the button."}
                </span>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
