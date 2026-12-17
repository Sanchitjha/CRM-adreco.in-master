"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Plus } from "lucide-react";
import type { QuoteRow } from "@/lib/quotation-lines";
import type { SelectionLists } from "@/lib/selection-lists";
import { InsulationChoice, PickOrType, Step } from "@/components/quotations/picker-parts";
import {
  controlPanelRow,
  heatPumpAccessoriesRow,
  hydroPneumaticRow,
  installationRow,
  plumbingRow,
  primaryPumpRow,
  pumpFlows,
  pumpHeads,
  pumpModels,
  returnLinePumpRow,
  tankAccessoriesRow,
  waterHeatingTankRow,
} from "@/lib/water-heating";

/**
 * The lines a water heating quotation has besides the heat pump, each added by choosing what its line says, in the order of the
 * company's "Water Heating System CRM" sheet: the tank, the control panel, the primary circulation pump, the hot water return
 * line pump, the plumbing, the pressure pump, the accessories of the tank and of the heat pump, and the installation charges.
 * Each makes one line in the sample quotation's words, which can still be changed by hand on the quotation.
 */

export type WaterHeatingKind =
  | "TANK"
  | "PANEL"
  | "PRIMARY_PUMP"
  | "RETURN_PUMP"
  | "PLUMBING"
  | "PRESSURE_PUMP"
  | "TANK_ACCESSORIES"
  | "HP_ACCESSORIES"
  | "INSTALLATION";

/** In the order of the quotation. */
export const WATER_HEATING_KINDS: { key: WaterHeatingKind; label: string }[] = [
  { key: "TANK", label: "Tank" },
  { key: "PANEL", label: "Control panel" },
  { key: "PRIMARY_PUMP", label: "Circulation pump" },
  { key: "RETURN_PUMP", label: "Return line pump" },
  { key: "PLUMBING", label: "Plumbing" },
  { key: "PRESSURE_PUMP", label: "Pressure pump" },
  { key: "TANK_ACCESSORIES", label: "Tank accessories" },
  { key: "HP_ACCESSORIES", label: "Heat pump accessories" },
  { key: "INSTALLATION", label: "Installation" },
];

type Props = {
  lists: SelectionLists;
  /** Puts the line on the quotation. */
  onAdd: (row: QuoteRow) => void;
  /** Tells the person what was added. */
  onNote: (text: string) => void;
};

const AddButton = ({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) => (
  <button type="button" onClick={onClick} disabled={disabled} className="btn btn-secondary btn-sm">
    <Plus className="size-3.5" />
    {label}
  </button>
);

/** A box to type a figure or a few words in, as a step. */
function TypeStep({
  n,
  label,
  id,
  value,
  onChange,
  placeholder,
  disabled,
  list,
  inputMode,
}: {
  n: number;
  label: string;
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  list?: string;
  inputMode?: "decimal" | "numeric" | "text";
}) {
  return (
    <Step n={n} label={label} htmlFor={id}>
      <input
        id={id}
        aria-label={label}
        className="input py-1.5 text-sm"
        inputMode={inputMode}
        list={list}
        disabled={disabled}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </Step>
  );
}

/** The tank: material, thickness of the dish and of the shell, test pressure, capacity, insulation (two or three together), cladding. */
function TankForm({ lists, onAdd, onNote }: Props) {
  const [moc, setMoc] = useState("");
  const [dish, setDish] = useState("");
  const [shell, setShell] = useState("");
  const [pressure, setPressure] = useState("");
  const [capacity, setCapacity] = useState("");
  const [insulation, setInsulation] = useState<string[]>([]);
  const [cladding, setCladding] = useState("");
  const started = moc.trim() !== "";

  function add() {
    if (!started) return;
    onAdd(waterHeatingTankRow({ moc, dishThickness: dish, shellThickness: shell, testPressure: pressure, capacity, insulation, cladding }));
    onNote("Added a tank. Its line says the manhole (450 mm) and the port (100 mm), which are the same on every tank. Type its price.");
    setMoc("");
    setDish("");
    setShell("");
    setPressure("");
    setCapacity("");
    setInsulation([]);
    setCladding("");
  }

  return (
    <div className="space-y-3" data-testid="wh-form-TANK">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Step n={1} label="Material (MOC)" htmlFor="whTankMoc">
          <PickOrType id="whTankMoc" label="Tank material" options={lists.WH_TANK_MOC} value={moc} onChange={setMoc} typePlaceholder="e.g. SS 304" />
        </Step>
        <TypeStep n={2} label="Dish thickness (mm)" id="whTankDish" value={dish} onChange={setDish} placeholder="e.g. 6" disabled={!started} inputMode="decimal" />
        <TypeStep n={3} label="Shell thickness (mm)" id="whTankShell" value={shell} onChange={setShell} placeholder="e.g. 6" disabled={!started} inputMode="decimal" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Step n={4} label="Test pressure" htmlFor="whTankPressure">
          <PickOrType id="whTankPressure" label="Tank test pressure" options={lists.TANK_TEST_PRESSURE} value={pressure} onChange={setPressure} disabled={!started} typePlaceholder="e.g. 4 kg/cm2" />
        </Step>
        <TypeStep n={5} label="Capacity (liters)" id="whTankCapacity" value={capacity} onChange={setCapacity} placeholder="e.g. 7000" disabled={!started} inputMode="decimal" />
      </div>
      <Step n={6} label="Insulation (two or three can be chosen together)">
        <InsulationChoice name="whTankInsulation" label="Tank insulation" options={lists.TANK_INSULATION} value={insulation} onChange={setInsulation} disabled={!started} />
      </Step>
      <div className="max-w-sm">
        <Step n={7} label="Cladding" htmlFor="whTankCladding">
          <PickOrType id="whTankCladding" label="Tank cladding" options={lists.TANK_CLADDING} value={cladding} onChange={setCladding} disabled={!started} typePlaceholder="e.g. GI Cladding" />
        </Step>
      </div>
      <AddButton label="Add tank" onClick={add} disabled={!started} />
    </div>
  );
}

/** A pump (the primary circulation pump or the return line pump): make, then the model of a Grundfos pump (which fills the flow and the head in), flow and head. */
function PumpForm({ lists, onAdd, onNote, which }: Props & { which: "PRIMARY_PUMP" | "RETURN_PUMP" }) {
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [flow, setFlow] = useState("");
  const [head, setHead] = useState("");
  const models = useMemo(() => pumpModels(lists.PUMP_MODEL), [lists.PUMP_MODEL]);
  const flows = useMemo(() => pumpFlows(models), [models]);
  const heads = useMemo(() => pumpHeads(models), [models]);
  const started = make.trim() !== "";
  // The models of the sheet are Grundfos models: the list is offered for that make only.
  const hasModels = /^grundfos$/i.test(make.trim()) && models.length > 0;
  const name = which === "PRIMARY_PUMP" ? "primary circulation pump" : "hot water return line pump";

  function chooseModel(text: string) {
    setModel(text);
    const found = models.find((m) => m.text === text);
    if (found) {
      setFlow(found.flow);
      setHead(found.head);
    }
  }
  function add() {
    if (!started) return;
    const choice = { make, flow, head };
    onAdd(which === "PRIMARY_PUMP" ? primaryPumpRow(choice) : returnLinePumpRow(choice));
    onNote(`Added the ${name}. Type its price.`);
    setMake("");
    setModel("");
    setFlow("");
    setHead("");
  }
  const id = which === "PRIMARY_PUMP" ? "whPrimary" : "whReturn";

  return (
    <div className="space-y-3" data-testid={`wh-form-${which}`}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <Step n={1} label="Make" htmlFor={`${id}Make`}>
          <PickOrType
            id={`${id}Make`}
            label="Pump make"
            options={lists.PUMP_MAKE}
            value={make}
            onChange={(value) => {
              setMake(value);
              setModel("");
            }}
            typePlaceholder="e.g. Grundfos"
          />
        </Step>
        {hasModels && (
          <Step n={2} label="Model (fills the flow and the head)" htmlFor={`${id}Model`}>
            <select id={`${id}Model`} aria-label="Pump model" className="select py-1.5 text-sm" value={model} onChange={(e) => chooseModel(e.target.value)}>
              <option value="">Choose a model…</option>
              {models.map((m) => (
                <option key={m.text} value={m.text}>
                  {m.model} · {m.flow} LPH @ {m.head} m
                </option>
              ))}
            </select>
          </Step>
        )}
        <TypeStep n={hasModels ? 3 : 2} label="Flow (LPH)" id={`${id}Flow`} value={flow} onChange={setFlow} placeholder="e.g. 10000" disabled={!started} list={`${id}FlowList`} inputMode="decimal" />
        <datalist id={`${id}FlowList`}>
          {flows.map((f) => (
            <option key={f} value={f} />
          ))}
        </datalist>
        <TypeStep n={hasModels ? 4 : 3} label="Head (meters)" id={`${id}Head`} value={head} onChange={setHead} placeholder="e.g. 10" disabled={!started} list={`${id}HeadList`} inputMode="decimal" />
        <datalist id={`${id}HeadList`}>
          {heads.map((h) => (
            <option key={h} value={h} />
          ))}
        </datalist>
      </div>
      <AddButton label={which === "PRIMARY_PUMP" ? "Add circulation pump" : "Add return line pump"} onClick={add} disabled={!started} />
    </div>
  );
}

/** The pressure pump system: make, how many pumps work and stand by, flow, head, motor, pressure vessel, header, switch or transmitter, VFD or fixed speed. */
function PressurePumpForm({ lists, onAdd, onNote }: Props) {
  const [make, setMake] = useState("");
  const [arrangement, setArrangement] = useState("");
  const [flow, setFlow] = useState("");
  const [head, setHead] = useState("");
  const [motorKw, setMotorKw] = useState("2.2");
  const [vessel, setVessel] = useState("");
  const [header, setHeader] = useState("");
  const [controls, setControls] = useState<string[]>([]);
  const [drive, setDrive] = useState("");
  const started = make.trim() !== "";

  function add() {
    if (!started) return;
    onAdd(hydroPneumaticRow({ make, arrangement, flow, head, motorKw, vessel, header, controls, drive }));
    onNote("Added the pressure pump system. Type its price.");
    setMake("");
    setArrangement("");
    setFlow("");
    setHead("");
    setMotorKw("2.2");
    setVessel("");
    setHeader("");
    setControls([]);
    setDrive("");
  }

  return (
    <div className="space-y-3" data-testid="wh-form-PRESSURE_PUMP">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Step n={1} label="Make" htmlFor="whPressureMake">
          <PickOrType id="whPressureMake" label="Pressure pump make" options={lists.PUMP_MAKE} value={make} onChange={setMake} typePlaceholder="e.g. Grundfos" />
        </Step>
        <Step n={2} label="Pumps working and on standby" htmlFor="whPressureConfig">
          <PickOrType id="whPressureConfig" label="Pressure pump arrangement" options={lists.PUMP_CONFIG} value={arrangement} onChange={setArrangement} disabled={!started} typePlaceholder="e.g. 2 Working + 1 Standby" />
        </Step>
        <TypeStep n={3} label="Flow of each pump (LPH)" id="whPressureFlow" value={flow} onChange={setFlow} placeholder="e.g. 48000" disabled={!started} inputMode="decimal" />
        <TypeStep n={4} label="Head (meters)" id="whPressureHead" value={head} onChange={setHead} placeholder="e.g. 19" disabled={!started} inputMode="decimal" />
        <TypeStep n={5} label="Motor of each pump (kW)" id="whPressureMotor" value={motorKw} onChange={setMotorKw} placeholder="e.g. 2.2" disabled={!started} inputMode="decimal" />
        <TypeStep n={6} label="Pressure vessel (expansion tank)" id="whPressureVessel" value={vessel} onChange={setVessel} placeholder="e.g. 100 Liters (2 Nos.)" disabled={!started} />
      </div>
      <div className="max-w-xs">
        <Step n={7} label="Header type" htmlFor="whPressureHeader">
          <PickOrType id="whPressureHeader" label="Header type" options={lists.PRESSURE_HEADER_TYPE} value={header} onChange={setHeader} disabled={!started} typePlaceholder="e.g. SS 304" />
        </Step>
      </div>
      <Step n={8} label="Pressure switch or pressure transmitter (both can be chosen)">
        <InsulationChoice name="whPressureControl" label="Pressure switch or transmitter" options={lists.PRESSURE_CONTROL} value={controls} onChange={setControls} disabled={!started} placeholder="e.g. Pressure Switch" />
      </Step>
      <div className="max-w-xs">
        <Step n={9} label="VFD or fixed speed" htmlFor="whPressureDrive">
          <PickOrType id="whPressureDrive" label="Pressure pump drive" options={lists.DRIVE_TYPE} value={drive} onChange={setDrive} disabled={!started} typePlaceholder="e.g. VFD" />
        </Step>
      </div>
      <AddButton label="Add pressure pump" onClick={add} disabled={!started} />
    </div>
  );
}

/** The accessories of the tank, with the number of back up heaters (6 kW each). */
function TankAccessoriesForm({ onAdd, onNote }: Props) {
  const [units, setUnits] = useState("");
  return (
    <div className="flex flex-wrap items-end gap-3" data-testid="wh-form-TANK_ACCESSORIES">
      <div className="w-56">
        <Step n={1} label="Back up heaters of 6 kW" htmlFor="whHeaters">
          <select id="whHeaters" aria-label="Back up heaters" className="select py-1.5 text-sm" value={units} onChange={(e) => setUnits(e.target.value)}>
            <option value="">Choose how many…</option>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? "Unit" : "Units"}
              </option>
            ))}
          </select>
        </Step>
      </div>
      <AddButton
        label="Add tank accessories"
        disabled={units === ""}
        onClick={() => {
          onAdd(tankAccessoriesRow(Number(units)));
          onNote("Added the compulsory accessories of the tank. Type its price.");
          setUnits("");
        }}
      />
    </div>
  );
}

/** A line with fixed words: one button adds it (the words can still be changed on the quotation). */
function FixedLine({ kind, children }: { kind: WaterHeatingKind; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-3" data-testid={`wh-form-${kind}`}>
      {children}
    </div>
  );
}

export function WaterHeatingLineForm({ kind, lists, onAdd, onNote }: Props & { kind: WaterHeatingKind }) {
  const props = { lists, onAdd, onNote };
  const [panelMake, setPanelMake] = useState("L&T");
  const [plumbingMake, setPlumbingMake] = useState("Supreme");

  switch (kind) {
    case "TANK":
      return <TankForm {...props} />;
    case "PRIMARY_PUMP":
    case "RETURN_PUMP":
      return <PumpForm {...props} which={kind} />;
    case "PRESSURE_PUMP":
      return <PressurePumpForm {...props} />;
    case "TANK_ACCESSORIES":
      return <TankAccessoriesForm {...props} />;
    case "PANEL":
      return (
        <FixedLine kind={kind}>
          <div className="w-56">
            <TypeStep n={1} label="Parts make" id="whPanelMake" value={panelMake} onChange={setPanelMake} placeholder="e.g. L&T" />
          </div>
          <AddButton
            label="Add control panel"
            onClick={() => {
              onAdd(controlPanelRow(panelMake));
              onNote("Added the control panel, in the same words as on every quotation. Type its price.");
            }}
          />
        </FixedLine>
      );
    case "PLUMBING":
      return (
        <FixedLine kind={kind}>
          <div className="w-56">
            <Step n={1} label="Make" htmlFor="whPlumbingMake">
              <PickOrType id="whPlumbingMake" label="Plumbing make" options={lists.PLUMBING_MAKE} value={plumbingMake} onChange={setPlumbingMake} typePlaceholder="e.g. Supreme" />
            </Step>
          </div>
          <AddButton
            label="Add plumbing"
            onClick={() => {
              onAdd(plumbingRow(plumbingMake));
              onNote("Added the CPVC plumbing between the heat pump and the tank. Type its price.");
            }}
          />
        </FixedLine>
      );
    case "HP_ACCESSORIES":
      return (
        <FixedLine kind={kind}>
          <AddButton
            label="Add heat pump accessories"
            onClick={() => {
              onAdd(heatPumpAccessoriesRow());
              onNote("Added the accessories of the heat pump and the primary circulation pump. Type its price.");
            }}
          />
        </FixedLine>
      );
    case "INSTALLATION":
      return (
        <FixedLine kind={kind}>
          <AddButton
            label="Add installation charges"
            onClick={() => {
              onAdd(installationRow());
              onNote("Added the installation charges. A new water heating quotation has this line already. Type its price.");
            }}
          />
        </FixedLine>
      );
  }
}
