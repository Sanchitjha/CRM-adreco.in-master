import type { CatalogProduct, QuoteRow } from "@/lib/quotation-lines";
import type { QuotationSystemType } from "@/lib/selection-lists";

/**
 * The water heating quotation: the company's "Water Heating System CRM" sheet and its sample quotation say which lines such a
 * quotation has, in which order, and in whose words. This file holds those rules, free of React and the database: the kind of
 * system a quotation is for, the line each choice makes (a tank, a control panel, a circulation pump, a return line pump, the
 * plumbing, the pressure pump, the accessories, the installation charges) and the order the lines stand in. The notes of each
 * kind of quotation are in starter-points.ts.
 *
 * The wording is the sample quotation's. Every line can still be changed by hand on the quotation.
 */

/* ---------------------------------------------------------------------------------------------------------------
 * The kind of system
 * ------------------------------------------------------------------------------------------------------------- */

/** The two kinds of quotation the company makes, as the first choice on a new quotation. */
export const SYSTEM_TYPES = [
  { key: "WATER_HEATING", label: "Water Heating System", short: "Water heating" },
  { key: "SPACE_HEATING", label: "Space Heating System", short: "Space heating" },
] as const;

export type SystemType = QuotationSystemType;

/** A quotation made before the two kinds existed was a water heating one. */
export const DEFAULT_SYSTEM_TYPE: SystemType = "WATER_HEATING";

export const isSystemType = (value: unknown): value is SystemType => SYSTEM_TYPES.some((t) => t.key === value);

export const systemLabel = (type: SystemType): string => SYSTEM_TYPES.find((t) => t.key === type)?.label ?? "";

/* ---------------------------------------------------------------------------------------------------------------
 * Small helpers for the words
 * ------------------------------------------------------------------------------------------------------------- */

const isFigure = (text: string) => /^\d+(?:[.,]\d+)?$/.test(text.trim());
const plainFigure = (text: string) => text.trim().replace(",", ".");

/** A figure typed alone ("6", "7000") gets its unit ("6 mm"); anything with words in it is kept as typed. */
const withUnit = (text: string, unit: string): string => {
  const t = text.trim();
  return isFigure(t) ? `${plainFigure(t)} ${unit}` : t;
};

/** "a", "a and b", "a, b and c". */
export function naturalJoin(items: readonly string[]): string {
  const list = items.map((i) => i.trim()).filter(Boolean);
  if (list.length <= 1) return list.join("");
  return `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
}

/** A head as it goes before "Meter Head": "13.5 meter", "15-meter" and "15" all mean 15 meters of head, said as the figure alone. */
function headFigure(text: string): string {
  const t = text.trim();
  const m = /^([\d.,]+)\s*-?\s*(?:m|mtr|meters?|metres?)?\s*(?:head)?$/i.exec(t);
  return m ? plainFigure(m[1]) : t;
}

const row = (description: string): QuoteRow => ({ description, quantity: "1", unitPrice: "" });

/* ---------------------------------------------------------------------------------------------------------------
 * Circulation pump models
 * ------------------------------------------------------------------------------------------------------------- */

export type PumpModel = {
  /** "CM 10-1" */
  model: string;
  /** The flow in litres an hour, as a figure: "10000". */
  flow: string;
  /** The head in meters, as a figure: "13.6". */
  head: string;
  /** The line as the pick-list has it: "CM 10-1: 10000 LPH @ 13.6 meter". */
  text: string;
};

/** A model from the pick-list, "CM 10-1: 10000 LPH @ 13.6 meter"; null for a line that does not say its flow and head. */
export function parsePumpModel(text: string): PumpModel | null {
  const m = /^\s*(.+?)\s*:\s*([\d.,]+)\s*LPH\s*@\s*([\d.,]+)\s*(?:m|mtr|meters?|metres?)?\s*$/i.exec(text);
  if (!m) return null;
  return { model: m[1], flow: plainFigure(m[2]), head: plainFigure(m[3]), text: text.trim() };
}

/** The models of a pick-list that say their flow and head, in the list's order. */
export const pumpModels = (list: readonly string[]): PumpModel[] => list.flatMap((t) => parsePumpModel(t) ?? []);

/** The flows the models have, smallest first, each once: [3000, 5000, 10000, 17000, 22000]. */
export function pumpFlows(models: readonly PumpModel[]): string[] {
  return [...new Set(models.map((m) => Number(m.flow)))].sort((a, b) => a - b).map(String);
}

/** The heads the models have, smallest first, each once: [13.5, 13.6, 14.7, 14.8 ...]. */
export function pumpHeads(models: readonly PumpModel[]): string[] {
  return [...new Set(models.map((m) => Number(m.head)))].sort((a, b) => a - b).map(String);
}

/* ---------------------------------------------------------------------------------------------------------------
 * The lines
 * ------------------------------------------------------------------------------------------------------------- */

export type WaterHeatingTank = {
  /** MS or SS 304. */
  moc: string;
  /** The thickness of the dish ends and of the shell, in mm; typed. */
  dishThickness: string;
  shellThickness: string;
  testPressure: string;
  /** The capacity in liters; typed. */
  capacity: string;
  /** Two or three can be chosen together. */
  insulation: readonly string[];
  cladding: string;
};

/** A test pressure of the pick-list, "4 kg/cm2", as the sample quotation writes it: "4 Kg/ Cm2"; anything else as typed. */
function pressureText(text: string): string {
  const t = text.trim();
  const m = /^(\d+(?:[.,]\d+)?)\s*kg\s*\/\s*cm\s*2?$/i.exec(t);
  if (m) return `${plainFigure(m[1])} Kg/ Cm2`;
  return isFigure(t) ? `${plainFigure(t)} Kg/ Cm2` : t;
}

/**
 * An insulation of the pick-list as the sample quotation says it: "LRB 50 mm" is "50 mm Rockwool" (LRB is the rockwool), "Puff 50 mm"
 * is "50 mm Puff", "Nitrile 19 mm" is "19 mm Nitrile"; a cladding says "cladding" in small letters ("0.46 mm Aluminum cladding").
 */
export function insulationText(text: string): string {
  const t = text.trim().replace(/\bCladding\b/, "cladding");
  const m = /^([A-Za-z]+)\s+(\d+(?:[.,]\d+)?)\s*mm$/.exec(t);
  if (!m) return t;
  const material = /^lrb$/i.test(m[1]) ? "Rockwool" : m[1];
  return `${plainFigure(m[2])} mm ${material}`;
}

/**
 * The tank line, in the sample quotation's words: "MS Pressurized Hot Water Tank with 2-Layer Epoxy, Thickness: 6 mm Dish and 5 mm
 * Shell, Manhole: 450 mm, Port Size: 100 mm, Test Pressure: 4 Kg/ Cm2, Capacity: 7000 liters, Onsite Insulation: 50 mm Rockwool and
 * 0.46 mm Aluminum cladding." The manhole and the port are the same on every tank. A stainless tank has no epoxy.
 */
export function waterHeatingTankRow(c: WaterHeatingTank): QuoteRow {
  const moc = c.moc.trim();
  const lead = `${moc ? `${moc} ` : ""}Pressurized Hot Water Tank${/^ms$/i.test(moc) ? " with 2-Layer Epoxy" : ""}`;
  const dish = c.dishThickness.trim() === "" ? "" : `${withUnit(c.dishThickness, "mm")} Dish`;
  const shell = c.shellThickness.trim() === "" ? "" : `${withUnit(c.shellThickness, "mm")} Shell`;
  const thickness = naturalJoin([dish, shell]);
  const insulation = naturalJoin([...c.insulation, c.cladding].map(insulationText));
  const parts = [
    lead,
    thickness && `Thickness: ${thickness}`,
    "Manhole: 450 mm",
    "Port Size: 100 mm",
    c.testPressure.trim() && `Test Pressure: ${pressureText(c.testPressure)}`,
    c.capacity.trim() && `Capacity: ${withUnit(c.capacity, "liters")}`,
    insulation && `Onsite Insulation: ${insulation}`,
  ].filter(Boolean);
  return row(`${parts.join(", ")}.`);
}

/** The control panel line: the same words on every quotation, from the largest plant to the smallest. */
export function controlPanelRow(partsMake = "L&T"): QuoteRow {
  const make = partsMake.trim();
  return row(
    "IP65 Double door Control panel (1 Unit) with Main Incomer, Heat Pump Contactor, Voltage Relay, Indicator, Selector Switch, Inter-Connection with Electrical wires with Thimbles, Cable Glands, Ferrules, Outer PVC pipe (6 -10 Kg/cm2) etc. and all necessary accessories" +
      (make ? ` Parts Make: ${make}` : ""),
  );
}

export type PumpChoice = {
  make: string;
  /** The flow in litres an hour, as a figure or with its unit. */
  flow: string;
  /** The head in meters. */
  head: string;
};

/** "10000 LPH @ 10 Meter Head", with whatever of the flow and the head was given. */
function flowAndHead(c: PumpChoice): string[] {
  const flow = withUnit(c.flow, "LPH");
  const head = headFigure(c.head);
  if (flow && head) return [`Flow: ${flow} @ ${head} Meter Head`];
  if (flow) return [`Flow: ${flow}`];
  if (head) return [`Head: ${head} Meter`];
  return [];
}

/** "Primary Circulation Pump Make: Grundfos, Flow: 10000 LPH @ 10 Meter Head, SS 304 Impeller." */
export function primaryPumpRow(c: PumpChoice): QuoteRow {
  const make = c.make.trim();
  const parts = [...flowAndHead(c), "SS 304 Impeller"];
  return row(`Primary Circulation Pump${make ? ` Make: ${make}` : ""}, ${parts.join(", ")}.`);
}

/**
 * The hot water return line pump, with the automation the sample quotation names: "Hot water Return Line Pump with Anti-vibration
 * Mat, MS Stand, Make: Grundfos, Flow: 3000 LPH @ 15-meter Head SS 304 Impeller. Automation: PLC based Control Panel ...". Its head
 * is written "15-meter Head", as in the sample, and the impeller follows it without a comma.
 */
export function returnLinePumpRow(c: PumpChoice): QuoteRow {
  const make = c.make.trim();
  const flow = withUnit(c.flow, "LPH");
  const head = headFigure(c.head);
  const duty = flow && head ? `Flow: ${flow} @ ${head}-meter Head` : flow ? `Flow: ${flow}` : head ? `Head: ${head}-meter` : "";
  const parts = [...(make ? [`Make: ${make}`] : []), ...(duty ? [duty] : [])];
  return row(
    `Hot water Return Line Pump with Anti-vibration Mat, MS Stand, ${parts.join(", ")}${parts.length > 0 ? " " : ""}SS 304 Impeller. Automation: PLC based Control Panel with Overload protection, Temperature and Timer controls including RTD sensor probe and PT 100 wire.`,
  );
}

/** The plumbing line of a water heating quotation: only the heat pump and the tank are connected, and there is no pipe line. */
export function plumbingRow(make = "Supreme"): QuoteRow {
  const m = make.trim();
  return row(`CPVC Plumbing material for Heat Pump and Tank Interconnection only. Brass fittings, Union, Y strainer, Ball valve, Nitrile insulation${m ? ` Make: ${m}` : ""}`);
}

/** How many pumps work and how many stand by, from "2 Working + 1 Standby": its words for the line, and the pumps in all. */
export function pumpArrangement(text: string): { words: string; units: number | null } {
  const m = /^\s*(\d+)\s*working\s*(?:\+|&|and)\s*(\d+)\s*stand\s*-?\s*by\s*$/i.exec(text);
  if (!m) return { words: text.trim(), units: null };
  return { words: `${m[1]} Working & ${m[2]} standby`, units: Number(m[1]) + Number(m[2]) };
}

export type HydroChoice = {
  make: string;
  /** "2 Working + 1 Standby" */
  arrangement: string;
  flow: string;
  head: string;
  /** The motor of each pump, in kW. */
  motorKw: string;
  /** The pressure vessel (the expansion tank), such as "100 Liters (2 Nos.)". */
  vessel: string;
  /** The material of the header. */
  header: string;
  /** Pressure switch, pressure transmitter, or both. */
  controls: readonly string[];
  /** VFD or fixed speed. */
  drive: string;
};

/**
 * The pressure pump (the hydro pneumatic system), in the sample quotation's words: "Grundfos Hydro Pneumatic System, Hydro Multi S2
 * Vertical Pumps, 2 Working & 1 standby Contains 3 Units of pump on an Anti-Skid Platform with Common Suction and Discharge,
 * Header - Ball Valve – NRV - Pressure Transmitter, Pressure Switch, Control Panel: PLC based Controls with VFD, Overload and
 * Dry run protection and along with cascade and bypass option, Flow Rate: 48000 LPH @ 19 Meter Head Each Pump, 3 ph-50Hz - 2.2
 * kW, Base Cast Iron Casting, Impeller SS 304, Pressure Vessel 100 Liters (2 Nos.)". "Hydro Multi S2" is Grundfos's own model
 * name, so it is only written for that make.
 */
export function hydroPneumaticRow(c: HydroChoice): QuoteRow {
  const make = c.make.trim();
  const grundfos = /^grundfos$/i.test(make);
  const { words, units } = pumpArrangement(c.arrangement);
  const flow = withUnit(c.flow, "LPH");
  const head = headFigure(c.head);
  const motor = c.motorKw.trim();
  const vessel = c.vessel.trim();
  const header = c.header.trim();
  const controls = c.controls.map((x) => x.trim()).filter(Boolean);
  const drive = c.drive.trim();

  const grouped = `${words}${units === null ? "" : `${words ? " " : ""}Contains ${units} Units of pump`}`;
  const platform = `${grouped}${grouped ? " " : ""}on an Anti-Skid Platform with Common Suction and Discharge`;
  const pumps = [
    `${make ? `${make} ` : ""}Hydro Pneumatic System`,
    grundfos ? "Hydro Multi S2 Vertical Pumps" : "Vertical Pumps",
    `${platform}`,
  ];
  const headerLine = `Header${header ? ` Type ${header}` : ""} - Ball Valve – NRV${controls.length > 0 ? ` - ${controls.join(", ")}` : ""}`;
  const panel = `Control Panel: PLC based Controls${/^vfd$/i.test(drive) ? " with VFD" : drive ? ` (${drive})` : ""}, Overload and Dry run protection and along with cascade and bypass option`;
  const duty = flow || head ? `Flow Rate: ${flow}${flow && head ? " @ " : ""}${head ? `${head} Meter Head` : ""} Each Pump` : "";
  const electrical = `3 ph-50Hz${motor ? ` - ${withUnit(motor, "kW")}` : ""}`;
  const parts = [
    ...pumps,
    headerLine,
    panel,
    duty,
    electrical,
    "Base Cast Iron Casting",
    "Impeller SS 304",
    vessel && `Pressure Vessel ${withUnit(vessel, "Liters")}`,
  ].filter(Boolean);
  return row(parts.join(", "));
}

/** "Compulsory Accessories of Tank: Temperature & Pressure Gauge, ARV, Back Up Heater: 6 kW x 5 Units with Thermostat." */
export function tankAccessoriesRow(heaterUnits: number): QuoteRow {
  const n = Math.max(1, Math.round(heaterUnits));
  return row(
    `Compulsory Accessories of Tank: Temperature & Pressure Gauge, ARV, Back Up Heater: 6 kW x ${n} ${n === 1 ? "Unit" : "Units"} with Thermostat.`,
  );
}

/** The stand and the pad of the heat pump and of the circulation pump. */
export function heatPumpAccessoriesRow(): QuoteRow {
  return row("Accessories for Heat pump & Circulation Pump: MS Stand & Anti-vibration Pad.");
}

/** The charges for the work, which every water heating quotation has. */
export function installationRow(): QuoteRow {
  return row("Charges for installing, testing, commissioning, and supervision of Heat Pump");
}

/* ---------------------------------------------------------------------------------------------------------------
 * The order of the lines
 * ------------------------------------------------------------------------------------------------------------- */

/** The place of each kind of line on a water heating quotation, as the sample quotation has them. */
const ORDER: readonly [number, RegExp][] = [
  [1, /^supply of .*heat pump/i],
  [2, /pressurized hot water tank|^tank\b/i],
  [3, /^ip65 double door control panel/i],
  [4, /^primary circulation pump/i],
  [5, /return line pump/i],
  [6, /^cpvc plumbing material for heat pump and tank/i],
  [7, /hydro pneumatic system/i],
  [8, /^compulsory accessories of tank/i],
  [9, /^accessories for heat pump/i],
  [10, /^charges for installing, testing/i],
];

/** The place of a line in that order; null for a line of any other kind (one typed by hand, a spare part, a pipe). */
export function waterHeatingRank(line: Pick<QuoteRow, "description" | "productId">, products: readonly CatalogProduct[] = []): number | null {
  if (line.productId) {
    const product = products.find((p) => p.id === line.productId);
    return product && !product.isSparePart ? 1 : null;
  }
  const text = line.description.trim();
  return ORDER.find(([, re]) => re.test(text))?.[0] ?? null;
}

/**
 * Puts the lines of a water heating quotation in the order of the sample quotation: the heat pumps, the tanks, the control
 * panel, the pumps, the plumbing, the pressure pump, the accessories and the installation charges. Lines of the same kind keep
 * the order they were added in, and a line of another kind (one typed by hand) stays with the line before it.
 */
export function arrangeWaterHeatingRows(rows: readonly QuoteRow[], products: readonly CatalogProduct[] = []): QuoteRow[] {
  const groups: { rank: number; at: number; rows: QuoteRow[] }[] = [];
  let current: { rank: number; at: number; rows: QuoteRow[] } | null = null;
  for (const r of rows) {
    const rank = waterHeatingRank(r, products);
    if (rank !== null || current === null) {
      current = { rank: rank ?? 0, at: groups.length, rows: [r] };
      groups.push(current);
    } else {
      current.rows.push(r);
    }
  }
  return groups.sort((a, b) => a.rank - b.rank || a.at - b.at).flatMap((g) => g.rows);
}

/**
 * The lines a new water heating quotation starts with, because every one has them in the same words: the control panel, the plumbing
 * between the heat pump and the tank, the accessories of the heat pump and the pump, and the installation charges. Each can be
 * changed or taken off like any line; the others are added from the picker and put in their places.
 */
export function startingWaterHeatingRows(): QuoteRow[] {
  return [controlPanelRow(), plumbingRow(), heatPumpAccessoriesRow(), installationRow()];
}

/** Whether the quotation already has the installation charges line. */
export const hasInstallationLine = (rows: readonly QuoteRow[]): boolean => rows.some((r) => waterHeatingRank(r) === 10);
