"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { capacityChoices, machineForSelection, pipeRow, plainHeatPumpRow, tankRow } from "@/lib/guided-items";
import type { CatalogProduct, QuoteRow } from "@/lib/quotation-lines";
import { HEAT_PUMP_TYPES, type HeatPumpTypeKey, type SelectionLists } from "@/lib/selection-lists";

type Kind = "HEAT_PUMP" | "TANK" | "PIPE";

const KINDS: { key: Kind; label: string }[] = [
  { key: "HEAT_PUMP", label: "Heat pump" },
  { key: "TANK", label: "Tank" },
  { key: "PIPE", label: "Pipe" },
];

/** One numbered step: the order the company's sheet gives, left to right. */
function Step({ n, label, htmlFor, children }: { n: number; label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-500">
        <span className="flex size-4 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-600">{n}</span>
        {label}
      </label>
      {children}
    </div>
  );
}

/** A list to choose one value from; when the company's list is empty, the value is typed instead. */
function PickOrType({
  id,
  label,
  options,
  value,
  onChange,
  disabled,
  typePlaceholder,
}: {
  id: string;
  label: string;
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  typePlaceholder: string;
}) {
  if (options.length === 0) {
    return (
      <input id={id} aria-label={label} className="input py-1.5 text-sm" value={value} disabled={disabled} placeholder={typePlaceholder} onChange={(e) => onChange(e.target.value)} />
    );
  }
  return (
    <select id={id} aria-label={label} className="select py-1.5 text-sm" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
      <option value="">Choose…</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

/** Insulation: two or three of the choices can be taken together. When the company's list is empty it is typed. */
function InsulationChoice({
  name,
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  name: string;
  label: string;
  options: readonly string[];
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
}) {
  if (options.length === 0) {
    return (
      <input
        aria-label={label}
        className="input py-1.5 text-sm"
        value={value.join(", ")}
        disabled={disabled}
        placeholder="e.g. Nitrile 19 mm"
        onChange={(e) => onChange(e.target.value.split(",").map((s) => s.trim()).filter(Boolean))}
      />
    );
  }
  return (
    <fieldset aria-label={label} className="flex flex-wrap gap-x-3 gap-y-1" disabled={disabled}>
      {options.map((o) => (
        <label key={o} className="flex cursor-pointer items-center gap-1.5 text-sm text-slate-700">
          <input
            type="checkbox"
            name={name}
            value={o}
            checked={value.includes(o)}
            onChange={(e) => onChange(e.target.checked ? [...value, o] : value.filter((v) => v !== o))}
            className="size-4 rounded border-slate-300 accent-[var(--primary)]"
          />
          {o}
        </label>
      ))}
    </fieldset>
  );
}

/**
 * Adds a heat pump, a tank or a pipe to the quotation by choosing one thing after another, in the order of the company's
 * "For CRM" sheet. A heat pump is its type and then its capacity (from that type's list): the catalog machine of that type and
 * size is put on the quotation with its line, rows and points, and a size without a machine yet makes a plain line. A tank
 * is its material, thickness, capacity, insulation and cladding, a pipe its material, diameter, insulation, cladding and
 * make; each makes one line with the choices under it. The first step comes first: the later ones wait for it.
 */
export function GuidedItemPicker({
  products,
  lists,
  onPickMachine,
  onAddRow,
  onNote,
}: {
  products: CatalogProduct[];
  lists: SelectionLists;
  /** A catalog machine was chosen: put it on the quotation with everything it brings. */
  onPickMachine: (product: CatalogProduct) => void;
  /** A line of its own (a tank, a pipe, a size the catalog has no machine for). */
  onAddRow: (row: QuoteRow) => void;
  /** Tells the person what was added. */
  onNote: (text: string) => void;
}) {
  const [kind, setKind] = useState<Kind>("HEAT_PUMP");

  // Heat pump
  const [hpType, setHpType] = useState<HeatPumpTypeKey | "">("");
  const [hpCapacity, setHpCapacity] = useState("");
  const hpKind = HEAT_PUMP_TYPES.find((t) => t.key === hpType);
  const capacities = useMemo(
    () => (hpKind ? capacityChoices(hpKind.key, lists[hpKind.group], products) : []),
    [hpKind, lists, products],
  );

  // Tank
  const [tankMoc, setTankMoc] = useState("");
  const [tankThickness, setTankThickness] = useState("");
  const [tankCapacity, setTankCapacity] = useState("");
  const [tankInsulation, setTankInsulation] = useState<string[]>([]);
  const [tankCladding, setTankCladding] = useState("");

  // Pipe
  const [pipeMoc, setPipeMoc] = useState("");
  const [pipeDia, setPipeDia] = useState("");
  const [pipeInsulation, setPipeInsulation] = useState<string[]>([]);
  const [pipeCladding, setPipeCladding] = useState("");
  const [pipeMake, setPipeMake] = useState("");

  function addHeatPump() {
    if (!hpKind || hpCapacity === "") return;
    const kw = Number(hpCapacity);
    const machine = machineForSelection(products, hpKind.key, kw);
    if (machine) {
      onPickMachine(machine);
    } else {
      onAddRow(plainHeatPumpRow(hpKind.key, kw));
      onNote(
        `Added ${hpKind.name} ${kw} kW. The catalog has no ${hpKind.label} machine of ${kw} kW yet, so the line has only the standard wording and the size, with no specification rows. Type its price.`,
      );
    }
    setHpCapacity("");
  }

  function addTank() {
    if (tankMoc.trim() === "") return;
    onAddRow(tankRow({ moc: tankMoc, thickness: tankThickness, capacity: tankCapacity, insulation: tankInsulation, cladding: tankCladding }));
    onNote("Added a tank, with the choices under its line. Type its price.");
    setTankMoc("");
    setTankThickness("");
    setTankCapacity("");
    setTankInsulation([]);
    setTankCladding("");
  }

  function addPipe() {
    if (pipeMoc.trim() === "") return;
    onAddRow(pipeRow({ moc: pipeMoc, dia: pipeDia, insulation: pipeInsulation, cladding: pipeCladding, make: pipeMake }));
    onNote("Added a pipe, with the choices under its line. Type its price.");
    setPipeMoc("");
    setPipeDia("");
    setPipeInsulation([]);
    setPipeCladding("");
    setPipeMake("");
  }

  const tankStarted = tankMoc.trim() !== "";
  const pipeStarted = pipeMoc.trim() !== "";

  return (
    <div className="mb-3 rounded-lg border border-[var(--border)] p-3" data-testid="guided-picker">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500">Add step by step</span>
        <div role="group" aria-label="What to add" className="flex gap-1">
          {KINDS.map((k) => (
            <button
              key={k.key}
              type="button"
              aria-pressed={kind === k.key}
              onClick={() => setKind(k.key)}
              className={`btn btn-sm ${kind === k.key ? "btn-primary" : "btn-secondary"}`}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>

      {kind === "HEAT_PUMP" && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-44">
            <Step n={1} label="Type" htmlFor="guidedHpType">
              <select
                id="guidedHpType"
                aria-label="Heat pump type"
                className="select py-1.5 text-sm"
                value={hpType}
                onChange={(e) => {
                  setHpType(e.target.value as HeatPumpTypeKey | "");
                  setHpCapacity("");
                }}
              >
                <option value="">Choose a type…</option>
                {HEAT_PUMP_TYPES.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </select>
            </Step>
          </div>
          <div className="w-44">
            <Step n={2} label="Capacity" htmlFor="guidedHpCapacity">
              <select
                id="guidedHpCapacity"
                aria-label="Heat pump capacity"
                className="select py-1.5 text-sm"
                value={hpCapacity}
                disabled={!hpKind}
                onChange={(e) => setHpCapacity(e.target.value)}
              >
                <option value="">{hpKind ? "Choose a capacity…" : "Choose the type first"}</option>
                {capacities.map((c) => (
                  <option key={c.kw} value={String(c.kw)}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Step>
          </div>
          <button type="button" onClick={addHeatPump} disabled={!hpKind || hpCapacity === ""} className="btn btn-secondary btn-sm">
            <Plus className="size-3.5" />
            Add heat pump
          </button>
        </div>
      )}

      {kind === "TANK" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Step n={1} label="Material (MOC)" htmlFor="guidedTankMoc">
              <PickOrType id="guidedTankMoc" label="Tank material" options={lists.TANK_MOC} value={tankMoc} onChange={setTankMoc} typePlaceholder="e.g. SS 304" />
            </Step>
            <Step n={2} label="Thickness (mm)" htmlFor="guidedTankThickness">
              <input
                id="guidedTankThickness"
                aria-label="Tank thickness"
                className="input py-1.5 text-sm"
                inputMode="decimal"
                disabled={!tankStarted}
                value={tankThickness}
                placeholder="e.g. 3"
                onChange={(e) => setTankThickness(e.target.value)}
              />
            </Step>
            <Step n={3} label="Capacity (litres)" htmlFor="guidedTankCapacity">
              <input
                id="guidedTankCapacity"
                aria-label="Tank capacity"
                className="input py-1.5 text-sm"
                inputMode="decimal"
                disabled={!tankStarted}
                value={tankCapacity}
                placeholder="e.g. 2000"
                onChange={(e) => setTankCapacity(e.target.value)}
              />
            </Step>
          </div>
          <Step n={4} label="Insulation (two or three can be chosen together)">
            <InsulationChoice name="tankInsulation" label="Tank insulation" options={lists.TANK_INSULATION} value={tankInsulation} onChange={setTankInsulation} disabled={!tankStarted} />
          </Step>
          <div className="max-w-sm">
            <Step n={5} label="Cladding" htmlFor="guidedTankCladding">
              <PickOrType
                id="guidedTankCladding"
                label="Tank cladding"
                options={lists.TANK_CLADDING}
                value={tankCladding}
                onChange={setTankCladding}
                disabled={!tankStarted}
                typePlaceholder="e.g. GI Cladding"
              />
            </Step>
          </div>
          <button type="button" onClick={addTank} disabled={!tankStarted} className="btn btn-secondary btn-sm">
            <Plus className="size-3.5" />
            Add tank
          </button>
        </div>
      )}

      {kind === "PIPE" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Step n={1} label="Material (MOC)" htmlFor="guidedPipeMoc">
              <PickOrType id="guidedPipeMoc" label="Pipe material" options={lists.PIPE_MOC} value={pipeMoc} onChange={setPipeMoc} typePlaceholder="e.g. CPVC" />
            </Step>
            <Step n={2} label="Dia Ø (mm)" htmlFor="guidedPipeDia">
              <input
                id="guidedPipeDia"
                aria-label="Pipe diameter"
                className="input py-1.5 text-sm"
                inputMode="decimal"
                list="guidedPipeDiaList"
                disabled={!pipeStarted}
                value={pipeDia}
                placeholder="e.g. 65"
                onChange={(e) => setPipeDia(e.target.value)}
              />
              <datalist id="guidedPipeDiaList">
                {["125", "100", "80", "65"].map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </Step>
          </div>
          <Step n={3} label="Insulation (two or three can be chosen together)">
            <InsulationChoice name="pipeInsulation" label="Pipe insulation" options={lists.PIPE_INSULATION} value={pipeInsulation} onChange={setPipeInsulation} disabled={!pipeStarted} />
          </Step>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Step n={4} label="Cladding" htmlFor="guidedPipeCladding">
              <PickOrType
                id="guidedPipeCladding"
                label="Pipe cladding"
                options={lists.PIPE_CLADDING}
                value={pipeCladding}
                onChange={setPipeCladding}
                disabled={!pipeStarted}
                typePlaceholder="e.g. 0.46 mm Aluminum Cladding"
              />
            </Step>
            <Step n={5} label="Make" htmlFor="guidedPipeMake">
              <PickOrType id="guidedPipeMake" label="Pipe make" options={lists.PIPE_MAKE} value={pipeMake} onChange={setPipeMake} disabled={!pipeStarted} typePlaceholder="e.g. Supreme" />
            </Step>
          </div>
          <button type="button" onClick={addPipe} disabled={!pipeStarted} className="btn btn-secondary btn-sm">
            <Plus className="size-3.5" />
            Add pipe
          </button>
        </div>
      )}
    </div>
  );
}
