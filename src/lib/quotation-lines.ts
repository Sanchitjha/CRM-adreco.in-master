import type { PointRow } from "@/lib/quotation-points";
import { isHeatingCoolingHeatPump, isPoolHeatPump } from "@/lib/product-spec";
import type { QuotationSystemType } from "@/lib/selection-lists";

/**
 * Line-item rows as the quotation form holds them (everything is text until it is sent to the server), and the
 * rule for turning a pick from the product catalog into a row. Kept free of React so it can be unit-tested.
 */

export type QuoteRow = {
  description: string;
  quantity: string;
  unitPrice: string;
  /** Technical details printed under the description, one "Label: value" per line. Empty or missing for none. */
  specification?: string;
  /**
   * The catalog machine or part this line was made from. The quotation remembers it, so that the machine's specification
   * sheet prints after the quotation. Missing for a line typed by hand.
   */
  productId?: string;
};

/* ---------------------------------------------------------------------------------------------------------------
 * Rows copied from a spreadsheet or a Word table
 * ------------------------------------------------------------------------------------------------------------- */

/** A number as it is written in a cell: "7000", "7,000", "1,00,000", "₹7,000.50". Null when the cell is not a plain number. */
export function parseCellNumber(cell: string): number | null {
  const text = cell.replace(/[₹\s]/g, "").replace(/^rs\.?/i, "");
  if (!/^\d[\d,]*(\.\d+)?$/.test(text)) return null;
  const value = Number(text.replace(/,/g, ""));
  return Number.isFinite(value) ? value : null;
}

/** Words a table uses for its "unit" column, which sit between the description and the figures. */
const UNIT_WORDS = /^(?:set|sets|no|nos|pc|pcs|unit|units|lot|lots|pair|pairs|each|ea|mtr|mtrs|m|kg|kgs|ltr|ltrs|sqft|rm)\.?$/i;

/**
 * A row pasted from a table as tab-separated cells (description, optional unit, then quantity, rate and amount, with a
 * serial number in front perhaps) becomes line items. Null when the text holds no tab, so an ordinary paste is left
 * alone. Several lines make several rows. The amount is not kept: it is worked out from the quantity and rate.
 */
export function parsePastedRows(text: string): QuoteRow[] | null {
  if (!text.includes("\t")) return null;

  const rows: QuoteRow[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === "") continue;
    const cells = line.split("\t").map((c) => c.trim());

    // The description is the first cell with words in it; a serial number before it is dropped.
    const at = cells.findIndex((c) => c !== "" && parseCellNumber(c) === null);
    if (at === -1) continue;
    let rest = cells.slice(at + 1).filter((c) => c !== "");
    if (rest.length > 0 && UNIT_WORDS.test(rest[0])) rest = rest.slice(1);

    const figures: number[] = [];
    for (const cell of rest) {
      const n = parseCellNumber(cell);
      if (n === null) break;
      figures.push(n);
    }

    let quantity = "1";
    let unitPrice = "";
    if (figures.length >= 3) {
      quantity = String(figures[0]);
      unitPrice = String(figures[1]);
    } else if (figures.length === 2) {
      // Quantity and rate, unless both are the same number: then it is the rate and its amount, for one.
      if (figures[0] === figures[1]) unitPrice = String(figures[0]);
      else {
        quantity = String(figures[0]);
        unitPrice = String(figures[1]);
      }
    } else if (figures.length === 1) {
      unitPrice = String(figures[0]);
    }
    rows.push({ description: cells[at], quantity, unitPrice });
  }
  return rows.length > 0 ? rows : null;
}

/**
 * Puts rows pasted into the description of row `index` into the quote: the first one fills that row (keeping its own
 * quantity and price when the paste had none), the others follow it.
 */
export function applyPastedRows(rows: QuoteRow[], index: number, pasted: QuoteRow[]): QuoteRow[] {
  const [first, ...more] = pasted;
  const target = rows[index];
  if (!target || !first) return rows;
  const merged: QuoteRow = {
    description: first.description,
    quantity: first.unitPrice === "" && first.quantity === "1" ? target.quantity : first.quantity,
    unitPrice: first.unitPrice === "" ? target.unitPrice : first.unitPrice,
  };
  return [...rows.slice(0, index), merged, ...more, ...rows.slice(index + 1)];
}

/**
 * Takes the figures off the end of a description when they are only a copy of the line's own numbers, as in
 * "…Thermostat SET 1 7000 7000" on a line of 1 at 7,000 (a pasted table row). The figures must be exactly this line's
 * quantity, rate and amount (or its rate and amount), and a unit word such as SET or NOS in front of them goes too, so
 * a description that really ends in a number is never touched.
 */
export function stripEchoedFigures(description: string, quantity: number, unitPrice: number): string {
  const text = description.trim();
  const amount = Math.round(quantity * unitPrice * 100) / 100;
  const words = [...text.matchAll(/\S+/g)].map((m) => ({ word: m[0], end: (m.index ?? 0) + m[0].length }));

  const tailMatches = (count: number, expected: number[]) => {
    if (words.length <= count) return false;
    const tail = words.slice(-count).map((w) => parseCellNumber(w.word));
    return tail.every((n, i) => n !== null && n === expected[i]);
  };

  let drop = 0;
  if (tailMatches(3, [quantity, unitPrice, amount])) drop = 3;
  else if (tailMatches(2, [unitPrice, amount])) drop = 2;
  if (drop === 0) return text;

  let keep = words.length - drop;
  if (keep > 1 && UNIT_WORDS.test(words[keep - 1].word)) keep -= 1;
  const stripped = text.slice(0, words[keep - 1].end).trim();
  // What is left must still describe something: not nothing, and not just a number.
  return stripped === "" || parseCellNumber(stripped) !== null ? text : stripped;
}

export type CatalogProduct = {
  id: string;
  name: string;
  modelCode: string;
  isSparePart: boolean;
  /** The catalog's customer price, or null when none has been set. */
  customerPrice: number | null;
  /** Heating capacity in kW, which is shown next to the name in the picker when the name does not say it. */
  heatingCapacityKw?: number | null;
  /**
   * The product's technical details as "Label: value" lines (see product-spec.ts); empty when it has none, and when the
   * product has a specification sheet, which carries them and prints with the quotation.
   */
  specification?: string;
  /** The points kept on the product, which are added to the quotation's points when it is put on the quotation. */
  points?: PointRow[];
  /** The product's series and category, in which a word typed next to a capacity ("37 EVI") is looked for. */
  series?: string | null;
  category?: string | null;
  /**
   * The line this product makes on a quotation: its own wording, or Adreco's standard wording worked out from its
   * capacity (see machineLineText). Empty or missing when it has neither, and the name and model code are used.
   */
  line?: string;
  /** Whether the product has a specification sheet, printed after every quotation it is on. */
  hasSheet?: boolean;
  /**
   * Whether the product keeps its full specification (every row of its technical sheet). Such a machine brings all of those
   * rows under its line when it is put on a quotation, so it needs no sheet file to carry its details.
   */
  hasFullSpecification?: boolean;
};

/** The line text a catalog product produces: its own wording, or its name and model code, e.g. "EVI Heat Pump 30 kW (EVI-30)". */
export function catalogLineDescription(product: Pick<CatalogProduct, "name" | "modelCode" | "line">): string {
  const line = (product.line ?? "").trim();
  return line !== "" ? line : `${product.name} (${product.modelCode})`;
}

/**
 * Adds a catalog product to the quote's line items. Picking a product that is already on the quote adds one more
 * unit to its line; otherwise it takes over an untouched last row, or becomes a new line at the customer price, with the
 * product's specification under the description. The line remembers its product, so the quotation can print the
 * product's specification sheet. The price and the specification are copied once and stay editable, so a later catalog
 * change never alters a quote.
 */
export function addCatalogLine(rows: QuoteRow[], product: CatalogProduct): QuoteRow[] {
  const description = catalogLineDescription(product);

  // A line is known by its product when it has one (two machines can share the same wording), otherwise by its text.
  const existing = rows.findIndex((r) => (r.productId ? r.productId === product.id : r.description.trim() === description));
  if (existing !== -1) {
    return rows.map((r, i) => (i === existing ? { ...r, quantity: String((Number(r.quantity) || 0) + 1) } : r));
  }

  const line: QuoteRow = {
    description,
    quantity: "1",
    unitPrice: product.customerPrice === null ? "" : String(product.customerPrice),
    productId: product.id,
    ...(product.specification ? { specification: product.specification } : {}),
  };

  return appendLine(rows, line);
}

/** Puts a line on the quote: in place of an untouched last row (the empty one a new quote starts with), otherwise after the others. */
export function appendLine(rows: QuoteRow[], line: QuoteRow): QuoteRow[] {
  const last = rows[rows.length - 1];
  const lastIsUntouched =
    !!last && last.description.trim() === "" && last.unitPrice.trim() === "" && (last.specification ?? "").trim() === "";
  return lastIsUntouched ? [...rows.slice(0, -1), line] : [...rows, line];
}

/* ---------------------------------------------------------------------------------------------------------------
 * Adding a heat pump by its capacity
 * ------------------------------------------------------------------------------------------------------------- */

/** A capacity as it is typed, "37", "37 kW", "37kw" or "7,5", as a number; null when it is not one. */
export function parseCapacity(text: string): number | null {
  const match = /^\s*(\d+(?:[.,]\d+)?)\s*(?:kw)?\s*$/i.exec(text);
  if (!match) return null;
  const value = Number(match[1].replace(",", "."));
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** The capacity a name or model code states: "Commercial Heat Pump 37 kW" and "CHP-37KW" give 37, "3 kWh storage" gives nothing. */
function capacityInText(text: string): number | null {
  const match = /(\d+(?:[.,]\d+)?)\s*kw\b/i.exec(text);
  if (!match) return null;
  const value = Number(match[1].replace(",", "."));
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** The size a machine is called by: the one its name states ("Commercial Heat Pump 23 kW"), else its capacity; null when neither. */
export function machineNominalSize(product: Pick<CatalogProduct, "name" | "modelCode" | "heatingCapacityKw">): number | null {
  return capacityInText(product.name) ?? machineCapacity(product);
}

/**
 * A machine's capacity in kW: the figure kept on the product, and when none was filled in, the one its name or model code
 * states. A catalog entered before the capacity box existed can then still be found by typing its capacity.
 */
export function machineCapacity(product: Pick<CatalogProduct, "name" | "modelCode" | "heatingCapacityKw">): number | null {
  if (typeof product.heatingCapacityKw === "number" && product.heatingCapacityKw > 0) return product.heatingCapacityKw;
  return capacityInText(product.name) ?? capacityInText(product.modelCode);
}

/** What was typed in the capacity box: a capacity, and the words next to it that say which machine of that capacity. */
export type MachineQuery = { kw: number; words: string[] };

/**
 * Reads the capacity box: "37", "37 kW" and "7,5" are a capacity; "37 EVI", "evi 37 kW" and "37 kW commercial" are a
 * capacity with the words that choose between machines of the same size (an EVI heat pump of 37 kW and a commercial one
 * of 37 kW have different sheets). The words are lower-cased. Null when there is no capacity in it.
 */
export function parseMachineQuery(text: string): MachineQuery | null {
  const match = /(?:^|\s)(\d+(?:[.,]\d+)?)\s*(?:kw)?(?=\s|$)/i.exec(text);
  if (!match) return null;
  const kw = Number(match[1].replace(",", "."));
  if (!Number.isFinite(kw) || kw <= 0) return null;
  const rest = `${text.slice(0, match.index)} ${text.slice(match.index + match[0].length)}`;
  return { kw, words: rest.toLowerCase().split(/\s+/).filter(Boolean) };
}

/** True when every word is somewhere in the machine's name, model code, series or category. */
function mentionsAll(product: CatalogProduct, words: readonly string[]): boolean {
  if (words.length === 0) return true;
  const text = `${product.name} ${product.modelCode} ${product.series ?? ""} ${product.category ?? ""}`.toLowerCase();
  return words.every((w) => text.includes(w));
}

/**
 * The sizes in kW a machine is known by: the capacity kept on the product, and the one its name or model code states. They
 * are the same for most machines; a "23 kW" machine whose sheet says 23.3 kW is found by typing either.
 */
export function machineSizes(product: CatalogProduct): number[] {
  if (product.isSparePart) return [];
  const sizes = [machineCapacity(product), capacityInText(product.name), capacityInText(product.modelCode)];
  return sizes.filter((s): s is number => s !== null);
}

/**
 * The machines in the catalog with this capacity in kW (spare parts have none), narrowed to the ones that mention every
 * word given when there are any. A machine counts for its stored capacity and for the size its name or model code states.
 */
export function machinesByCapacity(products: readonly CatalogProduct[], kw: number, words: readonly string[] = []): CatalogProduct[] {
  return products.filter((p) => machineSizes(p).some((own) => Math.abs(own - kw) < 0.005) && mentionsAll(p, words));
}

/** Sizes in a list, written the way a title says them: "47 kW", "47 kW & 37 kW", "47 kW, 37 kW & 23 kW". */
function sizeList(sizes: readonly number[]): string {
  const text = sizes.map((s) => `${s} kW`);
  return text.length <= 1 ? (text[0] ?? "") : `${text.slice(0, -1).join(", ")} & ${text[text.length - 1]}`;
}

/**
 * The title line a quotation can start with, made from the heat pumps on it, in the words of the company's proposals:
 * "Commercial Offer – 47 kW & 37 kW Heat Pump – (Water Heating System)". The sizes are in the order of the lines, each once;
 * it says "Commercial Offer" when every machine is a commercial one (and just "Offer" otherwise), and "(Heating and
 * Cooling System)" when every machine heats and cools. Spare parts, swimming pool heat pumps and lines typed by hand are
 * left out. Null when no heat pump from the catalog is on the quotation: the title is then written by hand.
 */
export function suggestQuotationTitle(
  rows: readonly QuoteRow[],
  products: readonly CatalogProduct[],
  system?: QuotationSystemType,
): string | null {
  const byId = new Map(products.map((p) => [p.id, p]));
  const machines: CatalogProduct[] = [];
  const plainSizes: number[] = [];
  for (const row of rows) {
    const product = row.productId ? byId.get(row.productId) : undefined;
    if (product) {
      if (product.isSparePart || isPoolHeatPump(product) || machineCapacity(product) === null) continue;
      if (!machines.some((m) => m.id === product.id)) machines.push(product);
      continue;
    }
    if (/^Supply of (?:Hot Water )?Air source heat pump\b/i.test(row.description.trim())) {
      const m = /Output:\s*(\d+(?:[.,]\d+)?)\s*kW\b/i.exec(row.description);
      if (m) {
        const kw = Number(m[1].replace(",", "."));
        if (Number.isFinite(kw) && kw > 0 && !plainSizes.includes(kw)) plainSizes.push(kw);
      }
    }
  }
  if (machines.length === 0 && plainSizes.length === 0) return null;

  // A machine is called by its size ("Commercial Heat Pump 23 kW"), even when its sheet says 23.3 kW.
  const sizes = [
    ...new Set([
      ...machines.map((m) => capacityInText(m.name) ?? (machineCapacity(m) as number)),
      ...plainSizes,
    ]),
  ];
  const commercial = machines.length > 0 && machines.every((m) => /\bcommercial\b/i.test(`${m.category ?? ""} ${m.name}`));
  const cooling = system === "SPACE_HEATING" || (machines.length > 0 && machines.every((m) => isHeatingCoolingHeatPump(m)));
  const systemLabel =
    system === "SPACE_HEATING"
      ? "Space Heating System"
      : cooling
        ? "Heating and Cooling System"
        : "Water Heating System";
  return `${commercial ? "Commercial Offer" : "Offer"} – ${sizeList(sizes)} Heat Pump – (${systemLabel})`;
}

/**
 * The columns of the printed table of items. With prices it has them all. Without prices it lists the items only, and
 * keeps the quantity column only when some line is not for exactly one, so that a quantity is never lost.
 */
export function printedColumns(items: readonly { quantity: number }[], showPrices: boolean): { quantity: boolean; prices: boolean } {
  if (showPrices) return { quantity: true, prices: true };
  return { quantity: items.some((i) => i.quantity !== 1), prices: false };
}

/** The capacities the catalog's machines have, smallest first and each once: [7, 12, 21, 33, 52]. */
export function catalogCapacities(products: readonly CatalogProduct[]): number[] {
  const found = new Set<number>();
  for (const p of products) {
    const own = p.isSparePart ? null : machineCapacity(p);
    if (own !== null) found.add(own);
  }
  return [...found].sort((a, b) => a - b);
}
