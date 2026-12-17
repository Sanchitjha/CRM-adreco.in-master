/**
 * The specification a quotation line starts with when a machine is picked from the product catalog: the technical
 * details kept on the product. When the product has its full specification (every row of its technical sheet, see
 * Product.specification) those rows are the specification, all of them, in the order of the sheet. Otherwise it is worked
 * out from the heating capacity in kW and the rest of the product's record. One "Label: value" line for each detail the
 * product has; a detail it does not have is left out, never printed empty.
 */

type Figure = { toString(): string } | number | string | null | undefined;

export type SpecSource = {
  heatingCapacityKw?: Figure;
  inputPowerKw?: Figure;
  cop?: Figure;
  refrigerant?: string | null;
  compressor?: string | null;
  heatExchanger?: string | null;
  operatingRange?: string | null;
  warrantyMonths?: number | null;
  /** Every row of the machine's technical sheet, one "Label: value" a line; empty or missing when the product has none. */
  specification?: string | null;
};

/** A figure from the database (a Prisma Decimal prints as "30" or "30.00") as plain text: "30", "7.1", "4.35". Null when there is none. */
function plain(value: Figure): string | null {
  if (value === null || value === undefined) return null;
  const n = Number(value.toString());
  return Number.isFinite(n) && n > 0 ? String(n) : null;
}

const words = (value: string | null | undefined): string | null => {
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  return text === "" ? null : text;
};

/** "30 kW", or null when the product has no capacity. */
export function capacityText(kw: Figure): string | null {
  const text = plain(kw);
  return text === null ? null : `${text} kW`;
}

/** The rows of a product's own specification text: one to a line, blank lines and stray spaces dropped. */
export function specificationRows(text: string | null | undefined): string[] {
  return (text ?? "")
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line !== "");
}

export function buildSpecification(product: SpecSource, options: { warranty?: boolean } = {}): string {
  // The product's own specification is used as it is, all of it; only the warranty is added (and not twice), unless it is asked
  // not to be: the specification under a heat pump on a quotation has no warranty row (the warranty is in the terms).
  const withWarranty = options.warranty !== false;
  const own = specificationRows(product.specification);
  if (own.length > 0) {
    if (withWarranty && product.warrantyMonths && product.warrantyMonths > 0 && !own.some((row) => /^warranty\b/i.test(row))) {
      own.push(`Warranty: ${product.warrantyMonths} months`);
    }
    return own.join("\n");
  }
  const details: [string, string | null][] = [
    ["Heating capacity", capacityText(product.heatingCapacityKw)],
    ["Power input", capacityText(product.inputPowerKw)],
    ["COP", plain(product.cop)],
    ["Refrigerant", words(product.refrigerant)],
    ["Compressor", words(product.compressor)],
    ["Heat exchanger", words(product.heatExchanger)],
    ["Operating range", words(product.operatingRange)],
  ];
  const lines = details.flatMap(([label, value]) => (value === null ? [] : [`${label}: ${value}`]));
  // The warranty period always has a value (it defaults to 24 months), so on its own it says nothing about the machine.
  if (lines.length === 0) return "";
  if (withWarranty && product.warrantyMonths && product.warrantyMonths > 0) lines.push(`Warranty: ${product.warrantyMonths} months`);
  return lines.join("\n");
}

const HOT_WATER_LEAD = "Supply of Hot Water Air source heat pump, Hot water system with microprocessor controller along with necessary accessories";
const HEATING_COOLING_LEAD = "Supply of Air source heat pump, Heating and Cooling system with microprocessor controller along with necessary accessories";

/**
 * A heat pump that heats and cools: its category or its name says "heating and cooling" ("Heating & Cooling", "heating/cooling")
 * or "reversible", or it belongs to a central heating or space heating system (the company's space heating quotation words
 * its machine as "Heating and Cooling system"). Adreco words its line differently (see standardMachineLine).
 */
export function isHeatingCoolingHeatPump(product: { name?: string | null; category?: string | null }): boolean {
  return /\bheating\s*(?:and|&|\/|\+)\s*cooling\b|\breversible\b|\b(?:central|space)\s+heating\b/i.test(
    `${product.category ?? ""} ${product.name ?? ""}`,
  );
}

/**
 * Adreco's own wording for a heat pump on a quotation, as it stands in its proposals: the output, the input and the working
 * temperature, each taken from the machine's specification sheet ("Output: 47 kW, Input: 11 kW, working Temperature -7°C
 * to 43°C"). A hot water heat pump is "Supply of Hot Water Air source heat pump, Hot water system ..."; one that heats and
 * cools (see isHeatingCoolingHeatPump) is "Supply of Air source heat pump, Heating and Cooling system ...", as in the
 * company's quotation for a space heating system. Null when the product has no capacity, because without it there is
 * nothing to say. The input and the temperature are left out when the product does not have them, never written empty.
 */
export function standardMachineLine(product: SpecSource & { name?: string | null; category?: string | null }): string | null {
  const output = capacityText(product.heatingCapacityKw);
  if (output === null) return null;
  const input = capacityText(product.inputPowerKw);
  const range = words(product.operatingRange);
  return (
    (isHeatingCoolingHeatPump(product) ? HEATING_COOLING_LEAD : HOT_WATER_LEAD) +
    ` – Output: ${output}${input ? `, Input: ${input}` : ""}${range ? `, working Temperature ${range}` : ""}`
  );
}

/** A swimming pool heat pump (its category or its name says "pool"): it heats a pool, not a hot water system. */
export function isPoolHeatPump(product: { name?: string | null; category?: string | null }): boolean {
  return /\bpool\b/i.test(`${product.category ?? ""} ${product.name ?? ""}`);
}

/**
 * The line a machine makes on a quotation: the text kept on the product when there is one (the administrator's own
 * wording, which may run over several lines), otherwise the standard wording above. Null when it has neither, and the
 * quotation then falls back to the machine's name and model code. The standard wording is about a heat pump that heats
 * water or heats and cools, so a spare part and a swimming pool heat pump never get it: they have a line only when one was
 * written for them.
 */
export function machineLineText(
  product: SpecSource & { name?: string | null; category?: string | null; quotationLine?: string | null; isSparePart?: boolean },
): string | null {
  const own = (product.quotationLine ?? "").replace(/\r\n?/g, "\n").trim();
  if (own !== "") return own;
  return product.isSparePart || isPoolHeatPump(product) ? null : standardMachineLine(product);
}

/**
 * The capacity to show next to a product in a list, "30 kW", unless the product's name already says it ("EVI Heat Pump
 * 30 kW"), so that the same machine is not told twice.
 */
export function capacityHint(name: string, kw: Figure): string | null {
  const text = capacityText(kw);
  if (text === null) return null;
  const number = text.replace(/\s*kW$/, "").replace(/\./g, "\\.");
  return new RegExp(`(^|[^\\d.])${number}\\s*kw\\b`, "i").test(name) ? null : text;
}
