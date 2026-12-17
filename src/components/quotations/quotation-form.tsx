"use client";

import Link from "next/link";
import { useActionState, useState, type ClipboardEvent } from "react";
import { Plus, Trash2, TriangleAlert } from "lucide-react";
import { createQuotation, updateQuotation } from "@/app/(dashboard)/quotations/actions";
import { updateStandardPoints } from "@/app/(dashboard)/settings/actions";
import { INITIAL_ACTION_STATE } from "@/lib/action-state";
import { computeQuoteTotals } from "@/lib/validation/quotation";
import {
  addCatalogLine,
  appendLine,
  applyPastedRows,
  catalogCapacities,
  machinesByCapacity,
  parseMachineQuery,
  parsePastedRows,
  suggestQuotationTitle,
  type CatalogProduct,
  type QuoteRow,
} from "@/lib/quotation-lines";
import { addProductPoints, pointRows, pointsText, type PointRow } from "@/lib/quotation-points";
import { capacityHint } from "@/lib/product-spec";
import { formatINR } from "@/lib/utils";
import { emptySelectionLists, type SelectionLists } from "@/lib/selection-lists";
import { GuidedItemPicker } from "@/components/quotations/guided-item-picker";
import { PointsEditor } from "@/components/quotations/points-editor";
import {
  SYSTEM_TYPES,
  arrangeWaterHeatingRows,
  startingWaterHeatingRows,
  type SystemType,
} from "@/lib/water-heating";
import { replaceNotePoints } from "@/lib/starter-points";
import { SUGGESTED_FOR_QUOTATION } from "@/components/quotations/suggested-points";

type LeadOption = { id: string; customerName: string };
type Row = QuoteRow;

/** A saved quotation being changed: everything the form starts from, as text. */
export type ExistingQuotation = {
  id: string;
  quoteNumber: string;
  validUntil: string; // yyyy-mm-dd, or ""
  discountPct: string;
  gstPct: string;
  installationCharge: string;
  transportCharge: string;
  /** The title line printed above the items, or "". */
  title: string;
  /** Which kind of system the quotation is for. */
  systemType: SystemType;
  /** Whether the printed quotation shows prices. */
  showPrices: boolean;
  notes: string;
  terms: string;
  rows: QuoteRow[];
};

/** "EVI Heat Pump (EVI-30) — ₹6,85,000", with the capacity after the name when the name does not already say it. */
const catalogLabel = (p: CatalogProduct) => {
  const kw = capacityHint(p.name, p.heatingCapacityKw);
  return `${p.name}${kw ? ` · ${kw}` : ""} (${p.modelCode}) — ${p.customerPrice === null ? "no price set" : formatINR(p.customerPrice)}`;
};

/** The picker's lists when none were given: every step then asks for its value to be typed. */
const NO_LISTS = emptySelectionLists();

/** The lines a new quotation of this kind of system starts with. */
function startingRows(type: SystemType): Row[] {
  return type === "WATER_HEATING" ? startingWaterHeatingRows() : [{ description: "", quantity: "1", unitPrice: "" }];
}

/** The text of the lines, to tell whether a new quotation's lines were touched. */
const rowsKey = (rs: readonly Row[]) => JSON.stringify(rs.map((r) => [r.description, r.quantity, r.unitPrice, r.specification ?? "", r.productId ?? ""]));

/** A specification box is as tall as its lines, up to 26: a machine's full sheet (up to 24 rows with its warranty) shows without scrolling. */
const specRows = (text: string | undefined) => Math.min(26, Math.max(1, (text ?? "").split("\n").length));

const num = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export function QuotationForm({
  leads,
  products = [],
  selectionLists,
  standardPoints = [],
  canSaveStandardPoints = false,
  lockedLeadId,
  lockedSurveyId,
  existing,
}: {
  leads: LeadOption[];
  /** Active catalog products to pick line items from; empty hides the picker. */
  products?: CatalogProduct[];
  /** The pick-lists of the step by step item picker (capacities by heat pump type, tank and pipe choices), from Settings. */
  selectionLists?: SelectionLists;
  /** The company's standard points: a new quotation starts with them, and any quotation can put them back. */
  standardPoints?: PointRow[];
  /** Whether the signed-in person may change the standard points (an administrator): the points can then be saved as the standard from here. */
  canSaveStandardPoints?: boolean;
  lockedLeadId?: string;
  lockedSurveyId?: string;
  /** Given when a saved quotation is being changed; the form then saves over it instead of making a new one. */
  existing?: ExistingQuotation;
}) {
  const [state, formAction, pending] = useActionState(existing ? updateQuotation : createQuotation, INITIAL_ACTION_STATE);
  // A new water heating quotation starts with the lines every one has (the control panel, the plumbing, the accessories and the
  // installation charges); a space heating one, and any other, with an empty line.
  const [rows, setRows] = useState<Row[]>(existing?.rows.length ? existing.rows : startingRows("WATER_HEATING"));
  const [discountPct, setDiscountPct] = useState(existing?.discountPct ?? "0");
  const [gstPct, setGstPct] = useState(existing?.gstPct ?? "18");
  const [installation, setInstallation] = useState(existing?.installationCharge ?? "");
  const [transport, setTransport] = useState(existing?.transportCharge ?? "");
  // The title line printed above the items, and whether the printed quotation shows prices.
  const [title, setTitle] = useState(existing?.title ?? "");
  const [titleNote, setTitleNote] = useState<string | null>(null);
  const [showPrices, setShowPrices] = useState(existing?.showPrices ?? true);
  // Water heating or space heating: the first choice on a quotation. It decides which lines the step by step picker offers and
  // which of the company's standard notes a new quotation starts with.
  const [systemType, setSystemType] = useState<SystemType>(existing?.systemType ?? "WATER_HEATING");
  // A new quotation starts with the company's standard points (for its kind of system); a saved one with its own.
  const [points, setPoints] = useState<PointRow[]>(() => (existing ? pointRows(existing.terms) : startingPoints("WATER_HEATING")));
  // A heat pump added by typing its capacity: what was typed, what came of it, and the machines to choose from when several match.
  const [capacity, setCapacity] = useState("");
  const [capacityNote, setCapacityNote] = useState<string | null>(null);
  const [capacityChoices, setCapacityChoices] = useState<CatalogProduct[]>([]);
  // Whether the note is about points that were just added, so that it can point to where they are.
  const [noteHasPoints, setNoteHasPoints] = useState(false);

  const lockedLead = lockedLeadId ? leads.find((l) => l.id === lockedLeadId) : undefined;

  const parsedItems = rows.map((r) => ({
    description: r.description,
    specification: (r.specification ?? "").trim(),
    productId: r.productId ?? "",
    quantity: num(r.quantity),
    unitPrice: num(r.unitPrice),
  }));
  const totals = computeQuoteTotals({
    items: parsedItems,
    discountPct: num(discountPct),
    gstPct: num(gstPct),
    installationCharge: num(installation),
    transportCharge: num(transport),
  });

  const itemsJson = JSON.stringify(
    parsedItems.filter((i) => i.description.trim().length > 0).map((i) => ({
      description: i.description.trim(),
      ...(i.specification ? { specification: i.specification } : {}),
      ...(i.productId ? { productId: i.productId } : {}),
      quantity: Math.max(1, Math.round(i.quantity)),
      unitPrice: i.unitPrice,
    })),
  );

  function updateRow(i: number, patch: Partial<Row>) {
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }
  function addRow() {
    setRows((rs) => [...rs, { description: "", quantity: "1", unitPrice: "" }]);
  }
  function removeRow(i: number) {
    setRows((rs) => (rs.length === 1 ? rs : rs.filter((_, idx) => idx !== i)));
  }
  /** A row copied from a spreadsheet or table (cells separated by tabs) fills the row's own boxes instead of one long text. */
  function pasteIntoDescription(i: number, e: ClipboardEvent<HTMLTextAreaElement>) {
    const pasted = parsePastedRows(e.clipboardData.getData("text"));
    if (!pasted) return;
    e.preventDefault();
    setRows((rs) => applyPastedRows(rs, i, pasted));
  }
  /**
   * Water heating: a line added goes where it belongs in the company's sample quotation (the heat pumps, the tank, the panel, the
   * pumps ... the installation charges). Space heating: as added.
   */
  function place(rs: Row[]): Row[] {
    return systemType === "WATER_HEATING" ? arrangeWaterHeatingRows(rs, products) : rs;
  }
  /** The points a new quotation of this kind of system starts with: the standard points, with the Note of that kind of system. */
  function startingPoints(type: SystemType): PointRow[] {
    return standardPoints.length > 0 ? replaceNotePoints(standardPoints.map((row) => ({ ...row })), type) : [];
  }
  /**
   * Changing the kind of system: a new quotation whose points were not touched gets the Note of the other kind, one whose lines were
   * not touched the starting lines of the other kind, and a title that ends in the name of the kind of system ("(Water Heating
   * System)") says the other one.
   */
  function chooseSystem(next: SystemType) {
    if (next === systemType) return;
    if (!existing && rowsKey(rows) === rowsKey(startingRows(systemType))) setRows(startingRows(next));
    if (!existing && pointsText(points) === pointsText(startingPoints(systemType))) setPoints(startingPoints(next));
    setTitle((prev) => prev.replace(/\((?:Water Heating System|Space Heating System|Heating and Cooling System)\)/i, `(${next === "WATER_HEATING" ? "Water" : "Space"} Heating System)`));
    setSystemType(next);
  }
  /** A product goes on the quote as a line, and the points kept on it are added to the quotation's points. */
  function pickProduct(product: CatalogProduct) {
    setRows((rs) => place(addCatalogLine(rs, product)));
    setPoints((ps) => addProductPoints(ps, product));
  }
  /** A note under the capacity box; one that is not about points just added has no pointer to them. */
  function showNote(text: string | null) {
    setNoteHasPoints(false);
    setCapacityNote(text);
  }
  /**
   * Tells what putting a machine on the quotation did to the points, and whether its specification sheet will print, so
   * that both are seen even when the points are far down the page.
   */
  function announceMachine(product: CatalogProduct) {
    const hasPoints = (product.points ?? []).length > 0;
    // (Called right after the machine was picked, when `points` is still the list as it was.)
    const alreadyThere = hasPoints && addProductPoints(points, product).length === points.length;
    const sheet = product.hasSheet
      ? " Its specification sheet will print after the quotation."
      : product.hasFullSpecification
        ? " Its full specification is under the line; take out any row you do not want."
        : " It has no specification sheet yet; add one on its product page and it will print with every quotation this machine is on.";
    setCapacityChoices([]);
    if (!hasPoints) {
      showNote(
        `Added ${product.name}. No points are saved for this machine yet, so none were added; they can be saved on its product page, under Points on a quotation.${sheet}`,
      );
    } else if (alreadyThere) {
      showNote(`Added ${product.name}. Its points were already on the quotation.${sheet}`);
    } else {
      setCapacityNote(`Added ${product.name}, with its points.${sheet}`);
      setNoteHasPoints(true);
    }
  }
  function addFromCatalog(productId: string) {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    pickProduct(product);
    if (!product.isSparePart) announceMachine(product);
  }
  /**
   * "37" finds the 37 kW machine and adds it; "37 EVI" finds the EVI one of that size. When several match they are offered
   * to choose from, and when the size exists but nothing of it matches the words, the machines of that size are offered.
   */
  function addByCapacity() {
    const query = parseMachineQuery(capacity);
    setCapacityChoices([]);
    if (query === null) {
      showNote("Type the capacity in kW, for example 37, or with a word that says which one, for example 37 EVI.");
      return;
    }
    const { kw, words } = query;
    const asked = words.length > 0 ? ` matching “${words.join(" ")}”` : "";
    const sameSize = machinesByCapacity(products, kw);
    const found = words.length > 0 ? machinesByCapacity(products, kw, words) : sameSize;
    if (sameSize.length === 0) {
      const all = catalogCapacities(products);
      showNote(
        all.length > 0
          ? `There is no heat pump of ${kw} kW in the catalog. The catalog has ${all.join(", ")} kW.`
          : `There is no heat pump of ${kw} kW in the catalog, and no machine there has its capacity filled in yet. Fill in Heating capacity (kW) on the machine's product page, or pick the machine from the list above.`,
      );
    } else if (found.length === 0) {
      setCapacityChoices(sameSize);
      showNote(`There is no heat pump of ${kw} kW${asked}. The ${kw} kW ones are:`);
    } else if (found.length === 1) {
      pickProduct(found[0]);
      setCapacity("");
      announceMachine(found[0]);
    } else {
      setCapacityChoices(found);
      showNote(`There are ${found.length} heat pumps of ${kw} kW${asked}. Choose one:`);
    }
  }
  function chooseByCapacity(product: CatalogProduct) {
    pickProduct(product);
    setCapacity("");
    announceMachine(product);
  }
  /** Fills the title line from the heat pumps on the quotation, in the words of the company's proposals; it stays editable. */
  function suggestTitle() {
    const suggested = suggestQuotationTitle(rows, products, systemType);
    if (suggested === null) {
      setTitleNote("Add a heat pump from the catalog first, and the title is made from it. Or type the title yourself.");
      return;
    }
    setTitle(suggested);
    setTitleNote("Made from the heat pumps on this quotation. Change it as you like.");
  }
  /** The points on the form as the company's standard points from now on (a button for an administrator). */
  function saveStandardPoints(list: PointRow[]) {
    const data = new FormData();
    data.set("standardPoints", pointsText(list));
    return updateStandardPoints(INITIAL_ACTION_STATE, data);
  }

  const machines = products.filter((p) => !p.isSparePart);
  const spareParts = products.filter((p) => p.isSparePart);

  /** What the last machine or line added did, with the machines to choose from when several match. */
  const noteBlock = capacityNote ? (
    <div role="status" className="rounded-lg bg-[var(--primary-soft)] px-3 py-2 text-xs text-slate-700">
      <p>
        {capacityNote}
        {noteHasPoints && (
          <>
            {" "}
            <a href="#quotation-points" className="font-medium underline">
              See the points
            </a>
          </>
        )}
      </p>
      {capacityChoices.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-2">
          {capacityChoices.map((p) => (
            <button key={p.id} type="button" onClick={() => chooseByCapacity(p)} className="btn btn-secondary btn-sm">
              {p.name} ({p.modelCode})
            </button>
          ))}
        </div>
      )}
    </div>
  ) : null;

  return (
    <form action={formAction} className="space-y-8">
      <input type="hidden" name="itemsJson" value={itemsJson} />
      {existing && <input type="hidden" name="quoteId" value={existing.id} />}
      {lockedSurveyId && <input type="hidden" name="siteSurveyId" value={lockedSurveyId} />}

      {/* The kind of quotation: the first choice */}
      <div>
        <span id="systemTypeLabel" className="label">
          Quotation type
        </span>
        <input type="hidden" name="systemType" value={systemType} />
        <div role="radiogroup" aria-labelledby="systemTypeLabel" className="flex flex-wrap gap-2" data-testid="system-type">
          {SYSTEM_TYPES.map((t) => (
            <button
              key={t.key}
              type="button"
              role="radio"
              aria-checked={systemType === t.key}
              onClick={() => chooseSystem(t.key)}
              className={`btn ${systemType === t.key ? "btn-primary" : "btn-secondary"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="mt-1 text-xs text-slate-500">
          {systemType === "WATER_HEATING"
            ? "Heat pumps, tank, control panel, pumps and plumbing. The lines are put in the order of the company's water heating quotation."
            : "Heat pumps that heat and cool, tanks and pipes. Fan coil units, pumps and the other lines of a space heating system are not in the picker yet: add them as items."}
        </p>
      </div>

      {/* Lead */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="leadId" className="label">
            Lead / customer <span className="text-rose-500">*</span>
          </label>
          {lockedLead ? (
            <>
              <input type="hidden" name="leadId" value={lockedLead.id} />
              <div className="input bg-slate-50 text-slate-600">{lockedLead.customerName}</div>
            </>
          ) : (
            <select id="leadId" name="leadId" required className="select" defaultValue="">
              <option value="" disabled>
                Select a lead…
              </option>
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.customerName}
                </option>
              ))}
            </select>
          )}
        </div>
        <div>
          <label htmlFor="validUntil" className="label">
            Valid until
          </label>
          <input id="validUntil" name="validUntil" type="date" className="input" defaultValue={existing?.validUntil ?? ""} />
        </div>
      </div>

      {/* The title line printed above the items, and whether the printed quotation shows prices */}
      <div className="space-y-3">
        <div>
          <label htmlFor="title" className="label">
            Title line <span className="font-normal text-slate-400">(printed above the items, optional)</span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="title"
              name="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              autoComplete="off"
              placeholder="e.g. Commercial Offer – 47 kW & 37 kW Heat Pump – (Water Heating System)"
              className="input min-w-0 flex-1"
            />
            <button type="button" onClick={suggestTitle} className="btn btn-secondary btn-sm">
              Suggest from the machines
            </button>
          </div>
          {titleNote && (
            <p role="status" className="mt-1 text-xs text-slate-500">
              {titleNote}
            </p>
          )}
        </div>
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-[var(--border)] px-3 py-2">
          <input
            type="checkbox"
            id="withoutPrices"
            checked={!showPrices}
            onChange={(e) => setShowPrices(!e.target.checked)}
            className="mt-0.5 size-4 rounded border-slate-300 accent-[var(--primary)]"
          />
          {/* The checkbox is only the switch; the value that is saved is this hidden one. */}
          <input type="hidden" name="showPrices" value={showPrices ? "1" : "0"} />
          <span className="text-sm text-slate-800">
            Print this quotation without prices
            <span className="block text-xs text-slate-500">
              The printed copy then lists the items only (no unit prices, amounts or totals), as a scope of supply. The prices stay on the quotation here.
            </span>
          </span>
        </label>
      </div>

      {/* Line items */}
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900">Line items</h3>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {products.length > 0 && (
              <>
                <label htmlFor="catalogProduct" className="sr-only">
                  Add a product from the catalog
                </label>
                {/* No name and a fixed empty value: picking a product adds a row, then the box returns to its prompt. */}
                <select
                  id="catalogProduct"
                  value=""
                  onChange={(e) => addFromCatalog(e.target.value)}
                  className="select w-full min-w-0 py-1.5 text-sm sm:w-auto sm:max-w-80"
                >
                  <option value="">Add from product catalog…</option>
                  {machines.length > 0 && (
                    <optgroup label="Machines">
                      {machines.map((p) => (
                        <option key={p.id} value={p.id}>
                          {catalogLabel(p)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {spareParts.length > 0 && (
                    <optgroup label="Spare parts">
                      {spareParts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {catalogLabel(p)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </>
            )}
            <button type="button" onClick={addRow} className="btn btn-secondary btn-sm">
              <Plus className="size-3.5" />
              Add item
            </button>
          </div>
        </div>

        {/* Step by step, in the order of the company's sheet: a heat pump (type, then capacity), a tank or a pipe. */}
        <GuidedItemPicker
          products={products}
          lists={selectionLists ?? NO_LISTS}
          systemType={systemType}
          onPickMachine={(product) => {
            pickProduct(product);
            if (!product.isSparePart) announceMachine(product);
          }}
          onAddRow={(row) => setRows((rs) => place(appendLine(rs, row)))}
          onNote={showNote}
        />

        {/* A heat pump by its capacity: type 37 (or 37 EVI) and its line, points and specification sheet are added. */}
        {machines.length > 0 && (
          <div className="mb-3 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="capacityKw" className="text-xs font-medium text-slate-500">
                Add a heat pump by its capacity
              </label>
              <input
                id="capacityKw"
                list="capacityList"
                inputMode="decimal"
                autoComplete="off"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  addByCapacity();
                }}
                placeholder="kW, e.g. 37 or 37 EVI"
                className="input w-44 py-1.5 text-sm"
              />
              <datalist id="capacityList">
                {catalogCapacities(products).map((kw) => (
                  <option key={kw} value={String(kw)} />
                ))}
              </datalist>
              <button type="button" onClick={addByCapacity} className="btn btn-secondary btn-sm">
                Add by capacity
              </button>
            </div>
            {noteBlock}
          </div>
        )}
        {/* With no machine in the catalog the capacity box is not there, but what the step by step picker did is still told. */}
        {machines.length === 0 && noteBlock && <div className="mb-3">{noteBlock}</div>}

        <div className="overflow-hidden rounded-lg border border-[var(--border)]">
          <div className="hidden bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-500 sm:grid sm:grid-cols-[1fr_84px_120px_120px_36px] sm:gap-2">
            <span>Description</span>
            <span>Qty</span>
            <span>Unit price</span>
            <span className="text-right">Amount</span>
            <span />
          </div>
          <div className="divide-y divide-[var(--border)]">
            {rows.map((r, i) => {
              const amount = num(r.quantity) * num(r.unitPrice);
              return (
                // On a phone a line is a small card: the description across the top, quantity and price side by side
                // (each with a visible name, since the column headings are hidden), then the amount and the remove button.
                // From tablet width up the same pieces sit in one row under the headings ("sm:contents" drops the wrappers).
                <div
                  key={i}
                  className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-[1fr_84px_120px_120px_36px] sm:items-center"
                >
                  <div className="col-span-2 space-y-1.5 sm:col-span-1">
                    <textarea
                      aria-label="Description"
                      rows={2}
                      className="textarea py-1.5"
                      placeholder="e.g. EVI Heat Pump 30 kW (supply + install)"
                      value={r.description}
                      onChange={(e) => updateRow(i, { description: e.target.value })}
                      onPaste={(e) => pasteIntoDescription(i, e)}
                    />
                    {/* Filled in from the product when a machine is picked from the catalog; free to change or clear. */}
                    <textarea
                      aria-label="Specification"
                      rows={specRows(r.specification)}
                      className="textarea py-1.5 text-xs text-slate-600"
                      placeholder="Specification (optional): one detail to a line, e.g. Heating capacity: 30 kW"
                      value={r.specification ?? ""}
                      onChange={(e) => updateRow(i, { specification: e.target.value })}
                    />
                  </div>
                  <div className="sm:contents">
                    <span className="mb-1 block text-xs font-medium text-slate-500 sm:hidden">Qty</span>
                    <input
                      aria-label="Quantity"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      className="input py-1.5"
                      value={r.quantity}
                      onChange={(e) => updateRow(i, { quantity: e.target.value })}
                    />
                  </div>
                  <div className="sm:contents">
                    <span className="mb-1 block text-xs font-medium text-slate-500 sm:hidden">Unit price (₹)</span>
                    <input
                      aria-label="Unit price"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      className="input py-1.5"
                      placeholder="0"
                      value={r.unitPrice}
                      onChange={(e) => updateRow(i, { unitPrice: e.target.value })}
                    />
                  </div>
                  <div className="col-span-2 flex items-center justify-between gap-3 sm:contents">
                    <div className="text-sm font-medium tabular-nums text-slate-700 sm:pr-1 sm:text-right">
                      <span className="mr-2 text-xs font-medium text-slate-500 sm:hidden">Amount</span>
                      {formatINR(amount)}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeRow(i)}
                      aria-label="Remove item"
                      className="flex size-8 items-center justify-center justify-self-end rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 pointer-coarse:size-11"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        {products.length > 0 && (
          <p className="mt-2 text-xs text-slate-500">
            A machine picked from the product catalog brings its line (the standard wording for a heat pump, or the one saved on
            the product) and its price. Its specification sheet prints after the quotation by itself. A machine that has no sheet
            brings its specification instead, worked out from its kW and the details kept on the product, under the line. Change
            or clear anything for this quotation if you need to.
          </p>
        )}
      </section>

      {/* Charges + totals */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="discountPct" className="label">
              Discount (%)
            </label>
            <input
              id="discountPct"
              name="discountPct"
              type="number"
              min={0}
              max={100}
              className="input"
              value={discountPct}
              onChange={(e) => setDiscountPct(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="gstPct" className="label">
              GST (%)
            </label>
            <input
              id="gstPct"
              name="gstPct"
              type="number"
              min={0}
              max={100}
              className="input"
              value={gstPct}
              onChange={(e) => setGstPct(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="installationCharge" className="label">
              Installation (₹)
            </label>
            <input
              id="installationCharge"
              name="installationCharge"
              type="number"
              min={0}
              className="input"
              placeholder="0"
              value={installation}
              onChange={(e) => setInstallation(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="transportCharge" className="label">
              Transport (₹)
            </label>
            <input
              id="transportCharge"
              name="transportCharge"
              type="number"
              min={0}
              className="input"
              placeholder="0"
              value={transport}
              onChange={(e) => setTransport(e.target.value)}
            />
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-slate-50/60 p-4">
          <dl className="space-y-2 text-sm">
            <Line label="Subtotal" value={formatINR(totals.subtotal)} />
            {totals.discountAmount > 0 && (
              <Line label={`Discount (${num(discountPct)}%)`} value={`- ${formatINR(totals.discountAmount)}`} />
            )}
            {totals.installationCharge > 0 && <Line label="Installation" value={formatINR(totals.installationCharge)} />}
            {totals.transportCharge > 0 && <Line label="Transport" value={formatINR(totals.transportCharge)} />}
            <Line label={`GST (${num(gstPct)}%)`} value={formatINR(totals.gstAmount)} />
            <div className="mt-2 flex items-center justify-between border-t border-[var(--border)] pt-2.5">
              <dt className="font-semibold text-slate-900">Grand total</dt>
              <dd className="text-lg font-semibold tabular-nums text-brand-700">{formatINR(totals.grandTotal)}</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Notes, then the points (terms and conditions) */}
      <div>
        <label htmlFor="notes" className="label">
          Notes
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          className="textarea"
          placeholder="Scope of supply, recommended system…"
          defaultValue={existing?.notes ?? ""}
        />
      </div>
      <PointsEditor
        rows={points}
        onChange={setPoints}
        standard={startingPoints(systemType)}
        isNew={!existing}
        onSaveStandard={canSaveStandardPoints ? saveStandardPoints : undefined}
        // Until the company has standard points, an administrator can start from Adreco's standard terms and save them from here.
        suggested={canSaveStandardPoints && standardPoints.length === 0 ? SUGGESTED_FOR_QUOTATION : undefined}
      />
      <p className="text-xs text-slate-500">
        The specification sheet of each machine on the quotation prints after it by itself (it is added on the machine&apos;s
        product page). Other sheets, such as a drawing or a brochure, are added on the quotation page after you save, and print
        after the quotation as well.
      </p>

      {state.error && (
        <p className="form-error flex items-center gap-2">
          <TriangleAlert className="size-4" />
          {state.error}
        </p>
      )}

      <div className="flex items-center gap-3 border-t border-[var(--border)] pt-4">
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? "Saving…" : existing ? "Save changes" : "Save quotation"}
        </button>
        {existing && (
          <Link href={`/quotations/${existing.id}`} className="btn btn-secondary">
            Cancel
          </Link>
        )}
      </div>
    </form>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-slate-500">{label}</dt>
      <dd className="tabular-nums text-slate-700">{value}</dd>
    </div>
  );
}
