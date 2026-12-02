/**
 * The specification a quotation line starts with when a machine is picked from the product catalog: the technical
 * details kept on the product, worked out from its heating capacity in kW and the rest of its record. One "Label: value"
 * line for each detail the product has; a detail it does not have is left out, never printed empty.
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

export function buildSpecification(product: SpecSource): string {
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
  // The warranty period always has a value (it defaults to 12 months), so on its own it says nothing about the machine.
  if (lines.length === 0) return "";
  if (product.warrantyMonths && product.warrantyMonths > 0) lines.push(`Warranty: ${product.warrantyMonths} months`);
  return lines.join("\n");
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
