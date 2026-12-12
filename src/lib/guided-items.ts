import { machineLineText } from "@/lib/product-spec";
import { machineNominalSize, machineSizes, type CatalogProduct, type QuoteRow } from "@/lib/quotation-lines";
import { HEAT_PUMP_TYPES, type HeatPumpTypeKey } from "@/lib/selection-lists";

/**
 * The step-by-step item picker of a quotation (the company's "For CRM" sheet): a heat pump is chosen by its type and then its
 * capacity, a tank by its material, thickness, capacity, insulation and cladding, a pipe by its material, diameter,
 * insulation, cladding and make. This file holds the rules, free of React and the database: which catalog machine a type and
 * a capacity mean, which capacities to offer, and the line each choice makes on the quotation.
 */

/**
 * How far a size on the company's list ("10 kW") may be from a machine's own ("10.2 kW" on its sheet) for the machine to be
 * that size, in kW. The commercial list says 10 for the machine whose sheet says 10.2, and 23 for the one that says 23.3.
 */
export const SIZE_TOLERANCE_KW = 0.3;

const near = (a: number, b: number) => Math.abs(a - b) <= SIZE_TOLERANCE_KW + 1e-9;

/** The kind of heat pump a catalog product is, from its category and name; null for anything else (a central heating system, a part). */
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
 * Settings), and also the size of any catalog machine of that type that the list does not have, so that a machine added to
 * the catalog can always be chosen.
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
 * The line for a heat pump the catalog has no machine for yet (the sheet lists sizes whose own sheets have not come): its
 * standard wording with the size when it has one (the same as for any machine), otherwise its name. No price, no rows.
 */
export function plainHeatPumpRow(type: HeatPumpTypeKey, kw: number): QuoteRow {
  const kind = HEAT_PUMP_TYPES.find((t) => t.key === type);
  const name = `${kind?.name ?? "Heat Pump"} ${kw} kW`;
  const line = machineLineText({ name, category: kind?.name ?? null, heatingCapacityKw: kw });
  return { description: line ?? name, quantity: "1", unitPrice: "" };
}

/** A figure typed alone ("3", "2000", "7,5") gets its unit ("3 mm"); anything with words in it is kept as typed. */
const withUnit = (text: string, unit: string): string => {
  const t = text.trim();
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

export type PipeChoice = {
  moc: string;
  /** The diameter, Ø. */
  dia: string;
  insulation: readonly string[];
  cladding: string;
  make: string;
};

/** The line for a pipe: "Pipe – CPVC, Ø 65 mm", and under it the material, diameter, insulation, cladding and make. */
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
