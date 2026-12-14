import { machineLineText } from "@/lib/product-spec";
import { machineNominalSize, machineSizes, type CatalogProduct, type QuoteRow } from "@/lib/quotation-lines";
import {
  HEAT_PUMP_TYPES,
  PRESSURE_PUMP_CONFIGS,
  TANK_DEFAULTS,
  type HeatPumpTypeKey,
} from "@/lib/selection-lists";

/**
 * The step-by-step item picker of a quotation (the company's "For CRM" and "Water Heating System CRM" sheets).
 * This file holds the rules, free of React and the database: which catalog machine a type and a capacity mean,
 * which capacities to offer, and the line each choice makes on the quotation.
 */

/**
 * How far a size on the company's list ("10 kW") may be from a machine's own ("10.2 kW" on its sheet) for the machine to be
 * that size, in kW.
 */
export const SIZE_TOLERANCE_KW = 0.3;

const near = (a: number, b: number) => Math.abs(a - b) <= SIZE_TOLERANCE_KW + 1e-9;

/** The kind of heat pump a catalog product is, from its category and name; null for anything else. */
export function heatPumpTypeOf(product: { name?: string | null; category?: string | null }): HeatPumpTypeKey | null {
  const text = `${product.category ?? ""} ${product.name ?? ""}`;
  if (/\br[\s-]?290\b/i.test(text)) return "R290";
  if (/\bevi\b/i.test(text)) return "EVI";
  if (/\bpool\b|\bswimming\b/i.test(text)) return "POOL";
  if (/\bdomestic\b/i.test(text)) return "DOMESTIC";
  if (/\bcommercial\b/i.test(text)) return "COMMERCIAL";
  return null;
}

/** The catalog machine of this type that is this size, the nearest when two come close; null when the catalog has none. */
export function machineForSelection(products: readonly CatalogProduct[], type: HeatPumpTypeKey, kw: number): CatalogProduct | null {
  let best: { product: CatalogProduct; gap: number } | null = null;
  for (const product of products) {
    if (product.isSparePart || heatPumpTypeOf(product) !== type) continue;
    const gap = Math.min(...machineSizes(product).map((s) => Math.abs(s - kw)));
    if (Number.isFinite(gap) && near(gap, 0) && (best === null || gap < best.gap)) best = { product, gap };
  }
  return best?.product ?? null;
}

export type CapacityChoice = { kw: number; label: string };

/**
 * The capacities to offer for a heat pump type, smallest first, each once: the ones on the company's list (as text, from
 * Settings), and also the size of any catalog machine of that type that the list does not have.
 */
export function capacityChoices(type: HeatPumpTypeKey, listed: readonly string[], products: readonly CatalogProduct[]): CapacityChoice[] {
  const sizes: number[] = [];
  const add = (kw: number | null) => {
    if (kw !== null && Number.isFinite(kw) && kw > 0 && !sizes.some((s) => near(s, kw))) sizes.push(kw);
  };
  for (const text of listed) {
    const kw = Number(text.replace(",", "."));
    add(Number.isFinite(kw) ? kw : null);
  }
  for (const product of products) {
    if (!product.isSparePart && heatPumpTypeOf(product) === type) add(machineNominalSize(product));
  }
  return sizes.sort((a, b) => a - b).map((kw) => ({ kw, label: `${kw} kW` }));
}

/**
 * The line for a heat pump the catalog has no machine for yet: its standard wording with the size and working temperature
 * range from the company's sheet ("-7°C to 43°C" for Domestic/Commercial, "-25°C to 43°C" for EVI).
 */
export function plainHeatPumpRow(type: HeatPumpTypeKey, kw: number): QuoteRow {
  const kind = HEAT_PUMP_TYPES.find((t) => t.key === type);
  const name = `${kind?.name ?? "Heat Pump"} ${kw} kW`;
  const line = machineLineText({
    name,
    category: kind?.name ?? null,
    heatingCapacityKw: kw,
    operatingRange: kind?.operatingRange ?? null,
  });
  return { description: line ?? name, quantity: "1", unitPrice: "" };
}

/** A figure typed alone ("3", "2000", "7,5") gets its unit ("3 mm"); anything with words in it is kept as typed. */
const withUnit = (text: string, unit: string): string => {
  const t = text.trim();
  if (t === "") return "";
  return /^\d+(?:[.,]\d+)?$/.test(t) ? `${t.replace(",", ".")} ${unit}` : t;
};

/** "Label: value" rows for the values that were given, in order; a blank value has no row. */
function rowsOf(pairs: readonly (readonly [string, string])[]): string {
  return pairs
    .filter(([, value]) => value.trim() !== "")
    .map(([label, value]) => `${label}: ${value.trim()}`)
    .join("\n");
}

export type TankChoice = {
  moc: string;
  thickness: string;
  capacity: string;
  /** Two or three can be chosen together. */
  insulation: readonly string[];
  cladding: string;
};

/** The line for a tank: "Tank – SS 304, 2000 litres", and under it the material, thickness, capacity, insulation and cladding. */
export function tankRow(choice: TankChoice): QuoteRow {
  const moc = choice.moc.trim();
  const capacity = withUnit(choice.capacity, "litres");
  return {
    description: `Tank${moc ? ` – ${moc}` : ""}${capacity ? `${moc ? "," : " –"} ${capacity}` : ""}`,
    quantity: "1",
    unitPrice: "",
    specification: rowsOf([
      ["MOC", moc],
      ["Thickness", withUnit(choice.thickness, "mm")],
      ["Capacity", capacity],
      ["Insulation", choice.insulation.join(", ")],
      ["Cladding", choice.cladding],
    ]),
  };
}

export type WaterHeatingTankChoice = {
  moc: string;
  dishThickness: string;
  shellThickness: string;
  manhole?: string;
  portSize?: string;
  testPressure: string;
  capacity: string;
  insulation: readonly string[];
  cladding: string;
};

/**
 * Water Heating System tank wording matching Adreco's "Water Heating System CRM.pdf" item 2:
 * "MS Pressurized Hot Water Tank with 2-Layer Epoxy, Thickness: 6 mm and 6 mm, Manhole: 450 mm, Port Size: 100 mm,
 *  Test Pressure: 4 kg/cm2, Capacity: 7000 liters, Onsite Insulation: LRB 50 mm and 0.46 mm Aluminum Cladding."
 */
export function waterHeatingTankRow(choice: WaterHeatingTankChoice): QuoteRow {
  const moc = choice.moc.trim();
  let lead = "Pressurized Hot Water Tank";
  if (/^ms$/i.test(moc)) {
    lead = "MS Pressurized Hot Water Tank with 2-Layer Epoxy";
  } else if (/poly/i.test(moc)) {
    lead = `${moc} Hot Water Tank`;
  } else if (moc !== "") {
    lead = `${moc} Pressurized Hot Water Tank`;
  }

  const dish = withUnit(choice.dishThickness, "mm");
  const shell = withUnit(choice.shellThickness, "mm");
  const thicknessText = dish && shell ? `${dish} and ${shell}` : dish || shell;
  const manhole = withUnit(choice.manhole ?? TANK_DEFAULTS.manhole, "mm");
  const portSize = withUnit(choice.portSize ?? TANK_DEFAULTS.portSize, "mm");
  const testPressure = choice.testPressure.trim();
  const capacity = withUnit(choice.capacity, "liters");
  const insulationParts = choice.insulation.map((s) => s.trim()).filter(Boolean);
  const cladding = choice.cladding.trim();
  const onsiteParts = [...insulationParts, ...(cladding ? [cladding] : [])];

  const segments = [
    lead,
    thicknessText ? `Thickness: ${thicknessText}` : "",
    manhole ? `Manhole: ${manhole}` : "",
    portSize ? `Port Size: ${portSize}` : "",
    testPressure ? `Test Pressure: ${testPressure}` : "",
    capacity ? `Capacity: ${capacity}` : "",
    onsiteParts.length > 0 ? `Onsite Insulation: ${onsiteParts.join(" and ")}` : "",
  ].filter(Boolean);

  return {
    description: `${segments.join(", ")}.`,
    quantity: "1",
    unitPrice: "",
  };
}

export type ControlPanelChoice = {
  units?: string;
  make?: string;
  customText?: string;
};

export function defaultControlPanelText(units = "1 Unit", make = "L&T"): string {
  const u = units.trim() || "1 Unit";
  const m = make.trim() || "L&T";
  return `IP65 Double door Control panel (${u}) with Main Incomer, Heat Pump Contactor, Voltage Relay, Indicator, Selector Switch, Inter-Connection with Electrical wires with Thimbles, Cable Glands, Ferrules, Outer PVC pipe (6 -10 Kg/cm²) etc. and all necessary accessories Parts Make: ${m}`;
}

export function controlPanelRow(choice: ControlPanelChoice = {}): QuoteRow {
  const custom = choice.customText?.trim();
  return {
    description: custom || defaultControlPanelText(choice.units, choice.make),
    quantity: "1",
    unitPrice: "",
  };
}

export type PumpChoice = {
  make: string;
  model?: string;
  flow: string;
  head: string;
  impeller?: string;
};

/** Primary Circulation Pump wording from Water Heating System CRM.pdf item 4. */
export function circulationPumpRow(choice: PumpChoice): QuoteRow {
  const make = choice.make.trim();
  const model = choice.model?.trim() ?? "";
  const flow = withUnit(choice.flow, "LPH");
  const head = withUnit(choice.head, "Meter");
  const impeller = (choice.impeller ?? "SS 304 Impeller").trim();
  const flowHead = flow && head ? `${flow} @ ${head} Head` : flow || (head ? `${head} Head` : "");

  const parts = [
    `Primary Circulation Pump${make ? ` Make: ${make}` : ""}${model ? ` (${model})` : ""}`,
    flowHead ? `Flow: ${flowHead}` : "",
    impeller,
  ].filter(Boolean);

  return {
    description: `${parts.join(", ")}.`,
    quantity: "1",
    unitPrice: "",
  };
}

/** Hot Water Return Line Pump wording from Water Heating System CRM.pdf item 5 (including PT 100 wire). */
export function returnLinePumpRow(choice: PumpChoice): QuoteRow {
  const make = choice.make.trim();
  const model = choice.model?.trim() ?? "";
  const flow = withUnit(choice.flow, "LPH");
  const head = withUnit(choice.head, "meter");
  const impeller = (choice.impeller ?? "SS 304 Impeller").trim();
  const flowHead = flow && head ? `${flow} @ ${head} Head` : flow || (head ? `${head} Head` : "");

  const parts = [
    "Hot water Return Line Pump with Anti-vibration Mat, MS Stand",
    make ? `Make: ${make}${model ? ` (${model})` : ""}` : model ? `Model: ${model}` : "",
    flowHead ? `Flow: ${flowHead}` : "",
    impeller,
  ].filter(Boolean);

  return {
    description: `${parts.join(", ")}. Automation: PLC based Control Panel with Overload protection, Temperature and Timer controls including RTD sensor probe and PT 100 wire.`,
    quantity: "1",
    unitPrice: "",
  };
}

export type PlumbingChoice = {
  moc: string;
  make: string;
};

/** Interconnection Plumbing material wording from Water Heating System CRM.pdf item 6. */
export function plumbingRow(choice: PlumbingChoice): QuoteRow {
  const moc = choice.moc.trim() || "CPVC";
  const make = choice.make.trim();
  return {
    description: `${moc} Plumbing material for Heat Pump and Tank Interconnection only. Brass fittings, Union, Y strainer, Ball valve, Nitrile insulation${make ? ` Make: ${make}` : ""}`,
    quantity: "1",
    unitPrice: "",
  };
}

export type PressurePumpChoice = {
  configKey: "1+1" | "2+1";
  make: string;
  model?: string;
  flow: string;
  head: string;
  power?: string;
  expansionTank: string;
  headerType: string;
  controls: readonly string[];
  drive: string;
};

/** Hydro Pneumatic Pressure Pump wording matching Water Heating System CRM.pdf item 7 & Excel rows 54-58. */
export function pressurePumpRow(choice: PressurePumpChoice): QuoteRow {
  const cfg = PRESSURE_PUMP_CONFIGS.find((c) => c.key === choice.configKey) ?? PRESSURE_PUMP_CONFIGS[1];
  const make = choice.make.trim() || "Grundfos";
  const model = choice.model?.trim() || "Hydro Multi S2 Vertical Pumps";
  const flow = withUnit(choice.flow, "LPH");
  const head = withUnit(choice.head, "Meter");
  const power = choice.power?.trim() || "3 ph-50Hz - 2.2 kW";
  const headerType = choice.headerType.trim();
  const controlList = choice.controls.map((c) => c.trim()).filter(Boolean);
  const drive = choice.drive.trim() || "VFD";
  const expansionTank = choice.expansionTank.trim() || "Pressure Vessel 100 Liters (2 Nos.)";

  const headerDesc = [
    headerType ? `${headerType} Header` : "Header",
    "Ball Valve",
    "NRV",
    ...(controlList.length > 0 ? [controlList.join(", ")] : ["Pressure Transmitter, Pressure Switch"]),
  ].join(" – ");

  const flowRateText = flow && head ? `Flow Rate: ${flow} @ ${head} Head Each Pump` : flow ? `Flow Rate: ${flow} Each Pump` : "";
  const controlPanelDesc = `Control Panel: PLC based Controls with ${drive}, Overload and Dry run protection and along with cascade and bypass option`;

  const parts = [
    `${make} Hydro Pneumatic System, ${model}, ${cfg.label} Contains ${cfg.units} Units of pump on an Anti-Skid Platform with Common Suction and Discharge`,
    headerDesc,
    controlPanelDesc,
    flowRateText,
    power,
    "Base Cast Iron Casting, Impeller SS 304",
    expansionTank,
  ].filter(Boolean);

  return {
    description: parts.join(", "),
    quantity: "1",
    unitPrice: "",
  };
}

export type TankAccessoriesChoice = {
  heaterKw?: string;
  units: string;
};

/** Compulsory Accessories of Tank wording matching Water Heating System CRM.pdf item 8 & Excel rows 61-68. */
export function tankAccessoriesRow(choice: TankAccessoriesChoice): QuoteRow {
  const heaterKw = withUnit(choice.heaterKw?.trim() || "6", "kW");
  const units = choice.units.trim() || "1 Unit";
  return {
    description: `Compulsory Accessories of Tank: Temperature & Pressure Gauge, ARV, Back Up Heater: ${heaterKw} x ${units} with Thermostat.`,
    quantity: "1",
    unitPrice: "",
  };
}

/** Accessories for Heat pump & Primary Circulation Pump (mandatory per client call & PDF item 9). */
export function heatPumpAccessoriesRow(): QuoteRow {
  return {
    description: "Accessories for Heat pump & Primary Circulation Pump: MS Stand & Anti-vibration Pad.",
    quantity: "1",
    unitPrice: "",
  };
}

/** Installing, testing, commissioning and supervision charges (mandatory per client call & PDF item 10). */
export function commissioningRow(): QuoteRow {
  return {
    description: "Charges for installing, testing, commissioning, and supervision of Heat Pump.",
    quantity: "1",
    unitPrice: "",
  };
}

export type PipeChoice = {
  moc: string;
  /** The diameter, Ø. */
  dia: string;
  insulation: readonly string[];
  cladding: string;
  make: string;
};

/** The line for a pipe (Space Heating): "Pipe – CPVC, Ø 65 mm", and under it the material, diameter, insulation, cladding and make. */
export function pipeRow(choice: PipeChoice): QuoteRow {
  const moc = choice.moc.trim();
  const dia = withUnit(choice.dia, "mm");
  return {
    description: `Pipe${moc ? ` – ${moc}` : ""}${dia ? `${moc ? "," : " –"} Ø ${dia}` : ""}`,
    quantity: "1",
    unitPrice: "",
    specification: rowsOf([
      ["MOC", moc],
      ["Dia Ø", dia],
      ["Insulation", choice.insulation.join(", ")],
      ["Cladding", choice.cladding],
      ["Make", choice.make],
    ]),
  };
}
