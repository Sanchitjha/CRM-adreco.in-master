"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Check, Plus, Sparkles } from "lucide-react";
import {
  capacityChoices,
  circulationPumpRow,
  commissioningRow,
  controlPanelRow,
  defaultControlPanelText,
  heatPumpAccessoriesRow,
  machineForSelection,
  pipeRow,
  plainHeatPumpRow,
  plumbingRow,
  pressurePumpRow,
  returnLinePumpRow,
  tankAccessoriesRow,
  tankRow,
  waterHeatingTankRow,
} from "@/lib/guided-items";
import type { CatalogProduct, QuoteRow } from "@/lib/quotation-lines";
import {
  BACKUP_HEATER_UNITS,
  GRUNDFOS_PUMP_MODELS,
  HEAT_PUMP_TYPES,
  PRESSURE_DRIVE_OPTIONS,
  PRESSURE_PUMP_CONFIGS,
  PRESSURE_SWITCH_OPTIONS,
  QUOTATION_SYSTEM_TYPES,
  TANK_DEFAULTS,
  type HeatPumpTypeKey,
  type QuotationSystemType,
  type SelectionLists,
} from "@/lib/selection-lists";

type Kind =
  | "HEAT_PUMP"
  | "TANK"
  | "CONTROL_PANEL"
  | "CIRCULATION_PUMP"
  | "RETURN_LINE_PUMP"
  | "PRESSURE_PUMP"
  | "PLUMBING"
  | "ACCESSORIES"
  | "PIPE";

const WATER_HEATING_KINDS: { key: Kind; label: string }[] = [
  { key: "HEAT_PUMP", label: "Heat pump" },
  { key: "TANK", label: "Tank" },
  { key: "CONTROL_PANEL", label: "Control panel" },
  { key: "CIRCULATION_PUMP", label: "Circulation pump" },
  { key: "RETURN_LINE_PUMP", label: "Return line pump" },
  { key: "PRESSURE_PUMP", label: "Pressure pump" },
  { key: "PLUMBING", label: "Plumbing" },
  { key: "ACCESSORIES", label: "Accessories & site" },
];

const SPACE_HEATING_KINDS: { key: Kind; label: string }[] = [
  { key: "HEAT_PUMP", label: "Heat pump" },
  { key: "TANK", label: "Tank" },
  { key: "PIPE", label: "Pipe" },
  { key: "CONTROL_PANEL", label: "Control panel" },
  { key: "CIRCULATION_PUMP", label: "Circulation pump" },
  { key: "PRESSURE_PUMP", label: "Pressure pump" },
  { key: "ACCESSORIES", label: "Accessories & site" },
];

const FLOW_SUGGESTIONS = ["3000 LPH", "5000 LPH", "10000 LPH", "17000 LPH", "22000 LPH", "48000 LPH"];

/** One numbered step: the order the company's sheet gives, left to right. */
function Step({ n, label, htmlFor, children }: { n: number; label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-500">
        <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-600">{n}</span>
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
      <input
        id={id}
        aria-label={label}
        className="input py-1.5 text-sm"
        value={value}
        disabled={disabled}
        placeholder={typePlaceholder}
        onChange={(e) => onChange(e.target.value)}
      />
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

/** Multi-select checkbox list (used for Insulation and Pressure controls). */
function MultiChoice({
  name,
  label,
  options,
  value,
  onChange,
  disabled,
  placeholder,
}: {
  name: string;
  label: string;
  options: readonly string[];
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  if (options.length === 0) {
    return (
      <input
        aria-label={label}
        className="input py-1.5 text-sm"
        value={value.join(", ")}
        disabled={disabled}
        placeholder={placeholder ?? "e.g. Nitrile 19 mm"}
        onChange={(e) => onChange(e.target.value.split(",").map((s) => s.trim()).filter(Boolean))}
      />
    );
  }
  return (
    <fieldset aria-label={label} className="flex flex-wrap gap-x-3 gap-y-1.5" disabled={disabled}>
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

/** Shared Make + Model + Flow + Head picker for Circulation Pump and Return Line Pump (auto-fills Grundfos CM specs). */
function PumpFields({
  prefix,
  makes,
  make,
  model,
  flow,
  head,
  onMakeChange,
  onModelChange,
  onFlowChange,
  onHeadChange,
}: {
  prefix: string;
  makes: readonly string[];
  make: string;
  model: string;
  flow: string;
  head: string;
  onMakeChange: (val: string) => void;
  onModelChange: (val: string) => void;
  onFlowChange: (val: string) => void;
  onHeadChange: (val: string) => void;
}) {
  const isGrundfos = /^grundfos$/i.test(make.trim());

  function selectGrundfosModel(selected: string) {
    onModelChange(selected);
    const match = GRUNDFOS_PUMP_MODELS.find((m) => m.model === selected);
    if (match) {
      onFlowChange(match.flow);
      onHeadChange(match.head);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
      <Step n={1} label="Make" htmlFor={`${prefix}Make`}>
        <PickOrType
          id={`${prefix}Make`}
          label="Pump make"
          options={makes}
          value={make}
          onChange={(val) => {
            onMakeChange(val);
            if (!/^grundfos$/i.test(val.trim())) {
              onModelChange("");
            }
          }}
          typePlaceholder="e.g. Grundfos"
        />
      </Step>

      <Step n={2} label="Model" htmlFor={`${prefix}Model`}>
        {isGrundfos ? (
          <select
            id={`${prefix}Model`}
            aria-label="Grundfos pump model"
            className="select py-1.5 text-sm"
            value={model}
            onChange={(e) => selectGrundfosModel(e.target.value)}
          >
            <option value="">Choose model (or type flow)…</option>
            {GRUNDFOS_PUMP_MODELS.map((m) => (
              <option key={m.model} value={m.model}>
                {m.model} ({m.flow} @ {m.head})
              </option>
            ))}
          </select>
        ) : (
          <input
            id={`${prefix}Model`}
            aria-label="Pump model"
            className="input py-1.5 text-sm"
            value={model}
            placeholder="Optional model"
            onChange={(e) => onModelChange(e.target.value)}
          />
        )}
      </Step>

      <Step n={3} label="Flow" htmlFor={`${prefix}Flow`}>
        <input
          id={`${prefix}Flow`}
          aria-label="Pump flow"
          list={`${prefix}FlowList`}
          className="input py-1.5 text-sm"
          value={flow}
          placeholder="e.g. 10000 LPH"
          onChange={(e) => onFlowChange(e.target.value)}
        />
        <datalist id={`${prefix}FlowList`}>
          {FLOW_SUGGESTIONS.map((f) => (
            <option key={f} value={f} />
          ))}
        </datalist>
      </Step>

      <Step n={4} label="Head" htmlFor={`${prefix}Head`}>
        <input
          id={`${prefix}Head`}
          aria-label="Pump head"
          className="input py-1.5 text-sm"
          value={head}
          placeholder="e.g. 10 Meter"
          onChange={(e) => onHeadChange(e.target.value)}
        />
      </Step>
    </div>
  );
}

/**
 * Step-by-step item builder for Water Heating System and Space Heating System quotations, matching Adreco's
 * "Water Heating System CRM.xlsx", "Water Heating System CRM.pdf", and "For CRM" sheets.
 */
export function GuidedItemPicker({
  products,
  lists,
  system = "WATER_HEATING",
  onSystemChange,
  onPickMachine,
  onAddRow,
  onAddRows,
  onNote,
}: {
  products: CatalogProduct[];
  lists: SelectionLists;
  system?: QuotationSystemType;
  onSystemChange?: (system: QuotationSystemType) => void;
  onPickMachine: (product: CatalogProduct) => void;
  onAddRow: (row: QuoteRow) => void;
  onAddRows?: (rows: QuoteRow[]) => void;
  onNote: (text: string) => void;
}) {
  const [kind, setKind] = useState<Kind>("HEAT_PUMP");

  const kinds = system === "WATER_HEATING" ? WATER_HEATING_KINDS : SPACE_HEATING_KINDS;
  const activeKind: Kind = kinds.some((k) => k.key === kind) ? kind : "HEAT_PUMP";

  // 1. Heat pump
  const [hpType, setHpType] = useState<HeatPumpTypeKey | "">("");
  const [hpCapacity, setHpCapacity] = useState("");
  const hpKind = HEAT_PUMP_TYPES.find((t) => t.key === hpType);
  const capacities = useMemo(
    () => (hpKind ? capacityChoices(hpKind.key, lists[hpKind.group], products) : []),
    [hpKind, lists, products],
  );
  const matchedMachine = useMemo(
    () => (hpKind && hpCapacity !== "" ? machineForSelection(products, hpKind.key, Number(hpCapacity)) : null),
    [hpKind, hpCapacity, products],
  );

  // 2. Tank (Water Heating & Space Heating)
  const [tankMoc, setTankMoc] = useState("");
  const [tankDishThickness, setTankDishThickness] = useState("");
  const [tankShellThickness, setTankShellThickness] = useState("");
  const [tankManhole, setTankManhole] = useState<string>(TANK_DEFAULTS.manhole);
  const [tankPortSize, setTankPortSize] = useState<string>(TANK_DEFAULTS.portSize);
  const [tankTestPressure, setTankTestPressure] = useState("");
  const [tankCapacity, setTankCapacity] = useState("");
  const [tankInsulation, setTankInsulation] = useState<string[]>([]);
  const [tankCladding, setTankCladding] = useState("");

  // 3. Control panel
  const [panelUnits, setPanelUnits] = useState("1 Unit");
  const [panelMake, setPanelMake] = useState("L&T");
  const [panelText, setPanelText] = useState(() => defaultControlPanelText("1 Unit", "L&T"));

  // 4. Circulation pump
  const [circMake, setCircMake] = useState("Grundfos");
  const [circModel, setCircModel] = useState("");
  const [circFlow, setCircFlow] = useState("");
  const [circHead, setCircHead] = useState("");

  // 5. Return line pump
  const [retMake, setRetMake] = useState("Grundfos");
  const [retModel, setRetModel] = useState("");
  const [retFlow, setRetFlow] = useState("3000 LPH");
  const [retHead, setRetHead] = useState("15 meter");

  // 6. Pressure pump (Hydro Pneumatic)
  const [ppConfig, setPpConfig] = useState<"1+1" | "2+1">("2+1");
  const [ppMake, setPpMake] = useState("Grundfos");
  const [ppModel, setPpModel] = useState("Hydro Multi S2 Vertical Pumps");
  const [ppFlow, setPpFlow] = useState("48000 LPH");
  const [ppHead, setPpHead] = useState("19 Meter");
  const [ppPower, setPpPower] = useState("3 ph-50Hz - 2.2 kW");
  const [ppExpansion, setPpExpansion] = useState("Pressure Vessel 100 Liters (2 Nos.)");
  const [ppHeader, setPpHeader] = useState("SS 304");
  const [ppControls, setPpControls] = useState<string[]>(["Pressure Transmitter", "Pressure Switch"]);
  const [ppDrive, setPpDrive] = useState("VFD");

  // 7. Plumbing (Water Heating Interconnection)
  const [plumbMoc, setPlumbMoc] = useState("CPVC");
  const [plumbMake, setPlumbMake] = useState("Supreme");

  // 8. Compulsory Tank Accessories
  const [heaterKw, setHeaterKw] = useState("6 kW");
  const [heaterUnits, setHeaterUnits] = useState("1 Unit");

  // 9. Pipe (Space Heating)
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
        `Added ${hpKind.name} ${kw} kW${hpKind.operatingRange ? ` (${hpKind.operatingRange})` : ""}. The catalog has no ${hpKind.label} machine of ${kw} kW yet, so the standard wording and temperature range were added. Type its price.`,
      );
    }
    setHpCapacity("");
  }

  function addTank() {
    if (tankMoc.trim() === "") return;
    if (system === "WATER_HEATING") {
      onAddRow(
        waterHeatingTankRow({
          moc: tankMoc,
          dishThickness: tankDishThickness,
          shellThickness: tankShellThickness,
          manhole: tankManhole,
          portSize: tankPortSize,
          testPressure: tankTestPressure,
          capacity: tankCapacity,
          insulation: tankInsulation,
          cladding: tankCladding,
        }),
      );
      onNote("Added Water Heating tank with Dish/Shell thickness, Manhole, Port Size, Test Pressure, Capacity, Insulation and Cladding. Type its price.");
    } else {
      const combinedThickness =
        tankDishThickness && tankShellThickness && tankDishThickness !== tankShellThickness
          ? `${tankDishThickness} mm (Dish) / ${tankShellThickness} mm (Shell)`
          : tankDishThickness || tankShellThickness;
      onAddRow(
        tankRow({
          moc: tankMoc,
          thickness: combinedThickness,
          capacity: tankCapacity,
          insulation: tankInsulation,
          cladding: tankCladding,
        }),
      );
      onNote("Added a tank, with the choices under its line. Type its price.");
    }
    setTankMoc("");
    setTankDishThickness("");
    setTankShellThickness("");
    setTankTestPressure("");
    setTankCapacity("");
    setTankInsulation([]);
    setTankCladding("");
  }

  function addControlPanel() {
    onAddRow(controlPanelRow({ customText: panelText }));
    onNote("Added IP65 Double door Control panel. You can edit the wording or type its price below.");
  }

  function addCirculationPump() {
    if (circMake.trim() === "" && circFlow.trim() === "") return;
    onAddRow(circulationPumpRow({ make: circMake, model: circModel, flow: circFlow, head: circHead }));
    onNote("Added Primary Circulation Pump. Type its price.");
  }

  function addReturnLinePump() {
    if (retMake.trim() === "" && retFlow.trim() === "") return;
    onAddRow(returnLinePumpRow({ make: retMake, model: retModel, flow: retFlow, head: retHead }));
    onNote("Added Hot Water Return Line Pump with PLC automation and PT 100 wire. Type its price.");
  }

  function addPressurePump() {
    onAddRow(
      pressurePumpRow({
        configKey: ppConfig,
        make: ppMake,
        model: ppModel,
        flow: ppFlow,
        head: ppHead,
        power: ppPower,
        expansionTank: ppExpansion,
        headerType: ppHeader,
        controls: ppControls,
        drive: ppDrive,
      }),
    );
    onNote("Added Hydro Pneumatic Pressure Pump system. Type its price.");
  }

  function addPlumbing() {
    onAddRow(plumbingRow({ moc: plumbMoc, make: plumbMake }));
    onNote(`Added ${plumbMoc || "CPVC"} Interconnection Plumbing. Type its price.`);
  }

  function addTankAccessories() {
    onAddRow(tankAccessoriesRow({ heaterKw, units: heaterUnits }));
    onNote(`Added Compulsory Accessories of Tank (${heaterKw} x ${heaterUnits}). Type its price.`);
  }

  function addStandardWaterHeatingBundle() {
    const items: QuoteRow[] = [
      controlPanelRow({ units: panelUnits, make: panelMake }),
      plumbingRow({ moc: plumbMoc, make: plumbMake }),
      heatPumpAccessoriesRow(),
      commissioningRow(),
    ];
    if (onAddRows) onAddRows(items);
    else items.forEach(onAddRow);
    onNote("Added Control Panel, Interconnection Plumbing, Heat Pump & Circulation Pump Accessories, and Installation/Commissioning.");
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
    <div className="mb-4 rounded-xl border border-[var(--border)] bg-slate-50/40 p-3.5" data-testid="guided-picker">
      {onSystemChange && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Quotation type</span>
            <div role="group" aria-label="Quotation system type" className="flex gap-1">
              {QUOTATION_SYSTEM_TYPES.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  aria-pressed={system === s.key}
                  onClick={() => onSystemChange(s.key)}
                  className={`btn btn-sm ${system === s.key ? "btn-primary" : "btn-secondary"}`}
                >
                  {system === s.key && <Check className="size-3.5" />}
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          {system === "WATER_HEATING" && (
            <button
              type="button"
              onClick={addStandardWaterHeatingBundle}
              className="btn btn-secondary btn-sm text-xs"
              title="Adds Control Panel, Plumbing, MS Stand & Anti-vibration Pad, and Commissioning Charges"
            >
              <Sparkles className="size-3.5" />
              Add standard Water Heating items
            </button>
          )}
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500">Add step by step</span>
        <div role="group" aria-label="What to add" className="flex flex-wrap gap-1">
          {kinds.map((k) => (
            <button
              key={k.key}
              type="button"
              aria-pressed={activeKind === k.key}
              onClick={() => setKind(k.key)}
              className={`btn btn-sm ${activeKind === k.key ? "btn-primary" : "btn-secondary"}`}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>

      {activeKind === "HEAT_PUMP" && (
        <div className="space-y-2">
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
          {hpKind && (
            <p className="text-xs text-slate-500">
              {hpKind.operatingRange && <>Working temperature: <strong>{hpKind.operatingRange}</strong>. </>}
              {matchedMachine
                ? `Matches catalog product: ${matchedMachine.name} (${matchedMachine.modelCode})${matchedMachine.hasSheet ? " — PDF spec sheet will print with quotation." : " — full technical spec rows will be included."}`
                : hpCapacity !== ""
                  ? "No matching catalog product yet — standard Adreco wording & temperature range will be added."
                  : null}
            </p>
          )}
        </div>
      )}

      {activeKind === "TANK" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <Step n={1} label="Material (MOC)" htmlFor="guidedTankMoc">
              <PickOrType id="guidedTankMoc" label="Tank material" options={lists.TANK_MOC} value={tankMoc} onChange={setTankMoc} typePlaceholder="e.g. MS" />
            </Step>
            <Step n={2} label="Dish thickness (mm)" htmlFor="guidedTankDish">
              <input
                id="guidedTankDish"
                aria-label="Tank dish thickness"
                className="input py-1.5 text-sm"
                inputMode="decimal"
                disabled={!tankStarted}
                value={tankDishThickness}
                placeholder="e.g. 6"
                onChange={(e) => setTankDishThickness(e.target.value)}
              />
            </Step>
            <Step n={3} label="Shell thickness (mm)" htmlFor="guidedTankShell">
              <input
                id="guidedTankShell"
                aria-label="Tank shell thickness"
                className="input py-1.5 text-sm"
                inputMode="decimal"
                disabled={!tankStarted}
                value={tankShellThickness}
                placeholder="e.g. 6"
                onChange={(e) => setTankShellThickness(e.target.value)}
              />
            </Step>
            <Step n={4} label="Capacity (liters)" htmlFor="guidedTankCapacity">
              <input
                id="guidedTankCapacity"
                aria-label="Tank capacity"
                className="input py-1.5 text-sm"
                inputMode="decimal"
                disabled={!tankStarted}
                value={tankCapacity}
                placeholder="e.g. 7000"
                onChange={(e) => setTankCapacity(e.target.value)}
              />
            </Step>
          </div>

          {system === "WATER_HEATING" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Step n={5} label="Test pressure" htmlFor="guidedTankPressure">
                <PickOrType
                  id="guidedTankPressure"
                  label="Tank test pressure"
                  options={lists.TANK_TEST_PRESSURE}
                  value={tankTestPressure}
                  onChange={setTankTestPressure}
                  disabled={!tankStarted}
                  typePlaceholder="e.g. 4 kg/cm2"
                />
              </Step>
              <Step n={6} label="Manhole" htmlFor="guidedTankManhole">
                <input
                  id="guidedTankManhole"
                  aria-label="Tank manhole"
                  className="input py-1.5 text-sm"
                  disabled={!tankStarted}
                  value={tankManhole}
                  placeholder="450 mm"
                  onChange={(e) => setTankManhole(e.target.value)}
                />
              </Step>
              <Step n={7} label="Port size" htmlFor="guidedTankPortSize">
                <input
                  id="guidedTankPortSize"
                  aria-label="Tank port size"
                  className="input py-1.5 text-sm"
                  disabled={!tankStarted}
                  value={tankPortSize}
                  placeholder="100 mm"
                  onChange={(e) => setTankPortSize(e.target.value)}
                />
              </Step>
            </div>
          )}

          <Step n={system === "WATER_HEATING" ? 8 : 5} label="Insulation (select 2 or 3 together)">
            <MultiChoice
              name="tankInsulation"
              label="Tank insulation"
              options={lists.TANK_INSULATION}
              value={tankInsulation}
              onChange={setTankInsulation}
              disabled={!tankStarted}
            />
          </Step>

          <div className="max-w-sm">
            <Step n={system === "WATER_HEATING" ? 9 : 6} label="Cladding" htmlFor="guidedTankCladding">
              <PickOrType
                id="guidedTankCladding"
                label="Tank cladding"
                options={lists.TANK_CLADDING}
                value={tankCladding}
                onChange={setTankCladding}
                disabled={!tankStarted}
                typePlaceholder="e.g. 0.46 mm Aluminum Cladding"
              />
            </Step>
          </div>
          <button type="button" onClick={addTank} disabled={!tankStarted} className="btn btn-secondary btn-sm">
            <Plus className="size-3.5" />
            Add tank
          </button>
        </div>
      )}

      {activeKind === "CONTROL_PANEL" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Step n={1} label="Units" htmlFor="guidedPanelUnits">
              <input
                id="guidedPanelUnits"
                className="input py-1.5 text-sm"
                value={panelUnits}
                onChange={(e) => {
                  const val = e.target.value;
                  setPanelUnits(val);
                  setPanelText(defaultControlPanelText(val, panelMake));
                }}
                placeholder="1 Unit"
              />
            </Step>
            <Step n={2} label="Parts make" htmlFor="guidedPanelMake">
              <input
                id="guidedPanelMake"
                className="input py-1.5 text-sm"
                value={panelMake}
                onChange={(e) => {
                  const val = e.target.value;
                  setPanelMake(val);
                  setPanelText(defaultControlPanelText(panelUnits, val));
                }}
                placeholder="L&T"
              />
            </Step>
          </div>
          <Step n={3} label="Wording (editable)" htmlFor="guidedPanelText">
            <textarea
              id="guidedPanelText"
              rows={3}
              className="textarea py-1.5 text-sm"
              value={panelText}
              onChange={(e) => setPanelText(e.target.value)}
            />
          </Step>
          <button type="button" onClick={addControlPanel} className="btn btn-secondary btn-sm">
            <Plus className="size-3.5" />
            Add control panel
          </button>
        </div>
      )}

      {activeKind === "CIRCULATION_PUMP" && (
        <div className="space-y-3">
          <PumpFields
            prefix="guidedCirc"
            makes={lists.PUMP_MAKE}
            make={circMake}
            model={circModel}
            flow={circFlow}
            head={circHead}
            onMakeChange={setCircMake}
            onModelChange={setCircModel}
            onFlowChange={setCircFlow}
            onHeadChange={setCircHead}
          />
          <button type="button" onClick={addCirculationPump} disabled={circMake.trim() === "" && circFlow.trim() === ""} className="btn btn-secondary btn-sm">
            <Plus className="size-3.5" />
            Add circulation pump
          </button>
        </div>
      )}

      {activeKind === "RETURN_LINE_PUMP" && (
        <div className="space-y-3">
          <PumpFields
            prefix="guidedReturn"
            makes={lists.PUMP_MAKE}
            make={retMake}
            model={retModel}
            flow={retFlow}
            head={retHead}
            onMakeChange={setRetMake}
            onModelChange={setRetModel}
            onFlowChange={setRetFlow}
            onHeadChange={setRetHead}
          />
          <p className="text-xs text-slate-500">
            Includes Anti-vibration Mat, MS Stand, SS 304 Impeller, and PLC Control Panel with RTD sensor probe &amp; PT 100 wire.
          </p>
          <button type="button" onClick={addReturnLinePump} disabled={retMake.trim() === "" && retFlow.trim() === ""} className="btn btn-secondary btn-sm">
            <Plus className="size-3.5" />
            Add return line pump
          </button>
        </div>
      )}

      {activeKind === "PRESSURE_PUMP" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Step n={1} label="Configuration" htmlFor="guidedPpConfig">
              <select
                id="guidedPpConfig"
                className="select py-1.5 text-sm"
                value={ppConfig}
                onChange={(e) => setPpConfig(e.target.value as "1+1" | "2+1")}
              >
                {PRESSURE_PUMP_CONFIGS.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Step>
            <Step n={2} label="Make" htmlFor="guidedPpMake">
              <PickOrType id="guidedPpMake" label="Pressure pump make" options={lists.PUMP_MAKE} value={ppMake} onChange={setPpMake} typePlaceholder="Grundfos" />
            </Step>
            <Step n={3} label="Model / series" htmlFor="guidedPpModel">
              <input id="guidedPpModel" className="input py-1.5 text-sm" value={ppModel} onChange={(e) => setPpModel(e.target.value)} />
            </Step>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <Step n={4} label="Flow rate" htmlFor="guidedPpFlow">
              <input id="guidedPpFlow" className="input py-1.5 text-sm" value={ppFlow} onChange={(e) => setPpFlow(e.target.value)} placeholder="48000 LPH" />
            </Step>
            <Step n={5} label="Head" htmlFor="guidedPpHead">
              <input id="guidedPpHead" className="input py-1.5 text-sm" value={ppHead} onChange={(e) => setPpHead(e.target.value)} placeholder="19 Meter" />
            </Step>
            <Step n={6} label="Header type" htmlFor="guidedPpHeader">
              <PickOrType
                id="guidedPpHeader"
                label="Header type"
                options={lists.PRESSURE_HEADER_TYPE}
                value={ppHeader}
                onChange={setPpHeader}
                typePlaceholder="SS 304"
              />
            </Step>
            <Step n={7} label="Drive" htmlFor="guidedPpDrive">
              <PickOrType
                id="guidedPpDrive"
                label="Drive type"
                options={PRESSURE_DRIVE_OPTIONS}
                value={ppDrive}
                onChange={setPpDrive}
                typePlaceholder="VFD"
              />
            </Step>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Step n={8} label="Expansion tank / pressure vessel" htmlFor="guidedPpExpansion">
              <input
                id="guidedPpExpansion"
                className="input py-1.5 text-sm"
                value={ppExpansion}
                onChange={(e) => setPpExpansion(e.target.value)}
                placeholder="Pressure Vessel 100 Liters (2 Nos.)"
              />
            </Step>
            <Step n={9} label="Electrical rating" htmlFor="guidedPpPower">
              <input
                id="guidedPpPower"
                className="input py-1.5 text-sm"
                value={ppPower}
                onChange={(e) => setPpPower(e.target.value)}
                placeholder="3 ph-50Hz - 2.2 kW"
              />
            </Step>
          </div>

          <Step n={10} label="Pressure switch / transmitter">
            <MultiChoice
              name="pressureControls"
              label="Pressure controls"
              options={PRESSURE_SWITCH_OPTIONS}
              value={ppControls}
              onChange={setPpControls}
            />
          </Step>

          <button type="button" onClick={addPressurePump} className="btn btn-secondary btn-sm">
            <Plus className="size-3.5" />
            Add pressure pump
          </button>
        </div>
      )}

      {activeKind === "PLUMBING" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Step n={1} label="Plumbing material (MOC)" htmlFor="guidedPlumbMoc">
              <PickOrType
                id="guidedPlumbMoc"
                label="Plumbing material"
                options={lists.PLUMBING_MOC}
                value={plumbMoc}
                onChange={setPlumbMoc}
                typePlaceholder="CPVC"
              />
            </Step>
            <Step n={2} label="Make" htmlFor="guidedPlumbMake">
              <PickOrType
                id="guidedPlumbMake"
                label="Plumbing make"
                options={lists.PLUMBING_MAKE}
                value={plumbMake}
                onChange={setPlumbMake}
                typePlaceholder="Supreme"
              />
            </Step>
          </div>
          <p className="text-xs text-slate-500">
            Interconnection plumbing for Heat Pump and Tank only (Brass fittings, Union, Y strainer, Ball valve, Nitrile insulation).
          </p>
          <button type="button" onClick={addPlumbing} className="btn btn-secondary btn-sm">
            <Plus className="size-3.5" />
            Add plumbing
          </button>
        </div>
      )}

      {activeKind === "ACCESSORIES" && (
        <div className="space-y-4">
          <div className="space-y-2 rounded-lg border border-[var(--border)] bg-white p-3">
            <p className="text-xs font-semibold text-slate-700">Compulsory Accessories of Tank (Temperature &amp; Pressure Gauge, ARV, Back Up Heater with Thermostat)</p>
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-36">
                <Step n={1} label="Heater capacity" htmlFor="guidedHeaterKw">
                  <input id="guidedHeaterKw" className="input py-1.5 text-sm" value={heaterKw} onChange={(e) => setHeaterKw(e.target.value)} placeholder="6 kW" />
                </Step>
              </div>
              <div className="w-40">
                <Step n={2} label="Back up heater units" htmlFor="guidedHeaterUnits">
                  <select id="guidedHeaterUnits" className="select py-1.5 text-sm" value={heaterUnits} onChange={(e) => setHeaterUnits(e.target.value)}>
                    {BACKUP_HEATER_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </Step>
              </div>
              <button type="button" onClick={addTankAccessories} className="btn btn-secondary btn-sm">
                <Plus className="size-3.5" />
                Add tank accessories
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onAddRow(heatPumpAccessoriesRow());
                onNote("Added Heat Pump & Primary Circulation Pump Accessories (MS Stand & Anti-vibration Pad). Type its price.");
              }}
              className="btn btn-secondary btn-sm"
            >
              <Plus className="size-3.5" />
              Heat pump &amp; circulation pump accessories (MS Stand &amp; Pad)
            </button>
            <button
              type="button"
              onClick={() => {
                onAddRow(commissioningRow());
                onNote("Added Installation, Testing, Commissioning & Supervision charges. Type its price.");
              }}
              className="btn btn-secondary btn-sm"
            >
              <Plus className="size-3.5" />
              Installation, testing &amp; commissioning charges
            </button>
          </div>
        </div>
      )}

      {activeKind === "PIPE" && (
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
            <MultiChoice
              name="pipeInsulation"
              label="Pipe insulation"
              options={lists.PIPE_INSULATION}
              value={pipeInsulation}
              onChange={setPipeInsulation}
              disabled={!pipeStarted}
            />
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
