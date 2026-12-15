/**
 * Reading a machine's specification sheet into a product, so that an administrator does not type nine heat pumps by hand.
 *
 * Adreco's sheets are one page each: a title ("TECHNICAL SPECIFICATION OF 37 KW COMMERCIAL HEAT PUMP", or "Technical
 * Specifications: 18 kW Hot Water Heat Pump (ARC/PW/C/18)") and a table whose rows read "LABEL unit value" ("HEATING
 * CAPACITY KW 37", "POWER INPUT KW 8.9", "COP 4.1", "OUTDOOR TEMPERATURE OPERATING LIMIT °C MIN: - 7 /MAX: +43", ...).
 * The browser pulls the page's text out of the PDF (see components/products/pdf-lines.ts); this file turns those lines into
 * the details of a product, and into the draft an administrator looks over before anything is saved. It holds no
 * database or browser code, so it can be tested on its own.
 *
 * The text a PDF gives back is not always clean: a number can come out with a gap in it ("1 8" for 18, "15 30" for 1530,
 * "15. 5" for 15.5), a value can have wrapped onto the next line, and a blank cell stays blank. Gaps inside a number are
 * closed, and a figure that matters (the input power) is checked against the capacity and the COP, with a warning whenever
 * it had to be repaired, so that nothing wrong is saved without somebody seeing it.
 */

/* ---------------------------------------------------------------------------------------------------------------
 * The text of a page, as lines
 * ------------------------------------------------------------------------------------------------------------- */

/** A piece of text on a page and where it stands: PDF units, the origin at the bottom left, so a larger y is higher up. */
export type PageText = { x: number; y: number; text: string };

/** Pieces whose heights differ by no more than this (PDF units, about a point) are on the same line. */
const SAME_LINE = 2.5;

/**
 * The pieces of a page's text as the lines a reader sees: top of the page first, the pieces of one line left to right and
 * joined by a space. Extra spaces are dropped and empty pieces ignored.
 */
export function pageLines(items: readonly PageText[]): string[] {
  const sorted = items.filter((p) => p.text.trim() !== "").sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: PageText[][] = [];
  for (const piece of sorted) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(last[0].y - piece.y) <= SAME_LINE) last.push(piece);
    else lines.push([piece]);
  }
  return lines
    .map((line) =>
      line
        .sort((a, b) => a.x - b.x)
        .map((p) => p.text.trim())
        .join(" ")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter((line) => line !== "");
}

/* ---------------------------------------------------------------------------------------------------------------
 * The rows of a sheet
 * ------------------------------------------------------------------------------------------------------------- */

type RowKey =
  | "capacity" | "input" | "cop" | "supply" | "hotWater" | "compressor" | "compressorQty" | "fanType" | "fanQty" | "exchanger"
  | "refrigerant" | "refControl" | "defrost" | "flow" | "connection" | "sound" | "maxWater" | "range" | "protection"
  | "weight" | "grossWeight" | "length" | "width" | "height" | "testCondition";

/** The rows that are read, all of them: a sheet's every row ends up in the machine's specification. A row's label starts its line. */
const ROWS: { key: RowKey; label: RegExp; unit?: RegExp }[] = [
  { key: "capacity", label: /^heating capacity\b/i, unit: /^kw\b/i },
  { key: "input", label: /^(?:rated )?power input\b/i, unit: /^kw\b/i },
  { key: "cop", label: /^cop\b/i },
  { key: "supply", label: /^power supply\b/i, unit: /^v\/ph\/hz\b/i },
  { key: "hotWater", label: /^hot water output\b/i, unit: /^[,\s]*lph\b\s*(?:liters?|litres?)?\s*/i },
  { key: "compressor", label: /^compressor (?:type|brand)(?:\/brand)?\b/i },
  { key: "compressorQty", label: /^compressor quantity\b/i },
  { key: "fanType", label: /^fan type\b/i },
  { key: "fanQty", label: /^fan quantity\b/i },
  { key: "exchanger", label: /^heat exchanger\b/i },
  { key: "refrigerant", label: /^refrigerant\b(?!\s+control)/i },
  { key: "refControl", label: /^refrigerant control\b/i },
  { key: "defrost", label: /^defrosting\b/i },
  { key: "flow", label: /^nominal water flow\b/i, unit: /^m3\/h\b/i },
  { key: "connection", label: /^water connection\b/i, unit: /^m\s?m\b/i },
  { key: "sound", label: /^sound level\b/i, unit: /^db\(a\)/i },
  { key: "maxWater", label: /^maximum water temperature\b/i, unit: /^°c\b/i },
  { key: "range", label: /^outdoor temperature operating limit\b/i, unit: /^°c\b/i },
  { key: "protection", label: /^degree of protection\b/i },
  { key: "weight", label: /^net weight\b/i, unit: /^kg\b/i },
  { key: "grossWeight", label: /^gross weight\b/i, unit: /^kg\b/i },
  { key: "length", label: /^length\b/i, unit: /^m\s?m\b/i },
  { key: "width", label: /^width\b/i, unit: /^m\s?m\b/i },
  { key: "height", label: /^height\b/i, unit: /^m\s?m\b/i },
  { key: "testCondition", label: /^nominal test condition\b:?/i },
];

/** The words of a sheet that are not rows of the table but belong to it, so that they are not taken for an unknown row. */
const OTHER_LABELS = /^(?:particulars|product photo|note\b)/i;

/** The lines under the table: the dotted rule, the company's address and contact line, a page number. They are never rows. */
const isFooter = (line: string) => /^(?:…|\.{4,}|adreco engineering\b|contact\b|www\.)/i.test(line) || /@/.test(line) || /^\d+$/.test(line);

/** What a cell says when it has nothing to say ("N/A", "NA") and the unit of a count ("PC", "P c"), in front of a value. */
const FILLER = /^(?:n\/a|na|pcs?|p\s?c)\b\s*/i;

const isRowStart = (line: string) => ROWS.some((r) => r.label.test(line)) || OTHER_LABELS.test(line);

/** The value of a row: what follows its label, without the unit and the filler words. Empty when the cell is blank. */
function cellValue(line: string, row: (typeof ROWS)[number]): string {
  let rest = line.replace(row.label, "").trim();
  if (row.unit) rest = rest.replace(row.unit, "").trim();
  for (let i = 0; i < 3 && FILLER.test(rest); i++) rest = rest.replace(FILLER, "").trim();
  return rest;
}

/**
 * A number in a cell, with the gaps a PDF puts inside figures closed: "15. 5" is 15.5, "24 00" is 2400, "1 8" is 18.
 * `raw` is the figure as the sheet has it ("1 8") and `repaired` says that a gap had to be closed.
 */
function cellNumber(text: string): { value: number; repaired: boolean; raw: string } | null {
  const match = /^[≦≤<~]?\s*(\d[\d\s.]*)/.exec(text.trim());
  if (!match) return null;
  const raw = match[1].trim();
  const closed = raw.replace(/\s*\.\s*/g, ".").replace(/(?<=\d)\s+(?=\d)/g, "");
  const value = Number(closed);
  if (!Number.isFinite(value)) return null;
  return { value, repaired: /\d\s+[\d.]|\.\s+\d|\d\s+\./.test(raw), raw };
}

/** A figure written in the way of the sheets, without trailing zeros and with a plain dot: 4.10 → "4.1". */
const plain = (n: number) => String(Math.round(n * 1000) / 1000);

/** "MIN: - 7 /MAX: +43" as "-7°C to 43°C"; null when the cell does not say both limits. */
function operatingRange(text: string): string | null {
  const match = /min\s*:?\s*([+-]?\s*\d+(?:\.\d+)?)\s*(?:°\s*c)?\s*[/,;]?\s*max\s*:?\s*([+-]?\s*\d+(?:\.\d+)?)/i.exec(text);
  if (!match) return null;
  const limit = (s: string) => s.replace(/\s+/g, "").replace(/^\+/, "");
  return `${limit(match[1])}°C to ${limit(match[2])}°C`;
}

/** Spaces around a slash dropped and the rest tidied: "SCROLL/ GMCC/COPELAND" → "SCROLL/GMCC/COPELAND". */
const tidy = (text: string) => text.replace(/\s*\/\s*/g, "/").replace(/\s*～\s*/g, "~").replace(/\s+/g, " ").trim();

/**
 * A value the sheet wrote in capitals ("ELECTRONIC EXPANSION VALVE", "AXIAL") as a sentence ("Electronic expansion valve").
 * Anything with a small letter, a digit or a slash in it ("Shell in Tube", "R410A", "SCROLL/GMCC/COPELAND") stays as it is,
 * so that a brand or a code is never spoilt.
 */
function sentenceCase(text: string): string {
  return text.length > 3 && !/[a-z0-9/]/.test(text) ? text.charAt(0) + text.slice(1).toLowerCase() : text;
}

/** "Dry bulb temperature 20 ℃ , Wet bulb temperature 15 ℃ ." as "Dry bulb temperature 20 °C, Wet bulb temperature 15 °C". */
function testCondition(text: string): string {
  return text.replace(/\s*℃/g, " °C").replace(/\s+,/g, ",").replace(/\s+/g, " ").replace(/\s*\.$/, "").trim();
}

/* ---------------------------------------------------------------------------------------------------------------
 * A sheet as a product
 * ------------------------------------------------------------------------------------------------------------- */

/** What a sheet says about its machine. Every field is null when the sheet does not have it. */
export type ParsedSheet = {
  /** The title as printed. */
  title: string;
  /** The size the machine is called by, in kW: the one in the title or the file name ("37 KW" → 37, "10.2 kW" → 10.2). */
  sizeKw: number | null;
  /** The model code printed in brackets in the title, such as "ARC/PW/C/18". */
  modelCode: string | null;
  /** One of the company's categories, as far as the title or file name tells; null when it does not. */
  category: string | null;
  heatingCapacityKw: number | null;
  inputPowerKw: number | null;
  cop: number | null;
  refrigerant: string | null;
  /** The compressor and, when there is more than one, how many: "Copeland/GMCC (2 nos)". */
  compressor: string | null;
  heatExchanger: string | null;
  /** The outdoor temperatures it works between, "-7°C to 43°C". */
  operatingRange: string | null;
  /**
   * Every row of the sheet's table, in the order of the sheet, one "Label: value" a line ("Heating capacity: 71 kW", "Fan
   * quantity: 2", "Net weight: 590 kg"). This is what a quotation brings under the machine's line. A blank cell has no line.
   */
  specification: string;
  /** Things to look at before saving: a figure that had to be repaired, a value that does not fit the others, a blank cell. */
  warnings: string[];
};

/** The category a title or file name names. EVI is looked for first, because an EVI machine is also "commercial" or "domestic". */
export function categoryFromText(text: string): string | null {
  if (/\bevi\b/i.test(text)) return "EVI Heat Pump";
  if (/\bpool\b|\bswimming\b/i.test(text)) return "Swimming Pool Heat Pump";
  if (/\bdomestic\b/i.test(text)) return "Domestic Heat Pump";
  if (/\bcommercial\b/i.test(text)) return "Commercial Heat Pump";
  if (/\b(?:central|space)\s+heating\b/i.test(text)) return "Heat Pump Central Heating System";
  return null;
}

/** The size in kW in a text ("37 KW COMMERCIAL HEAT PUMP", "10.2 kW Hot Water", "37KW"); null when there is none. */
export function sizeFromText(text: string): number | null {
  const match = /(\d+(?:\.\d+)?)\s*kw\b/i.exec(text);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** A model code in brackets, like "(ARC/PW/C/18)": capitals and digits with at least one slash or dash in them. */
function modelCodeFromTitle(title: string): string | null {
  const match = /\(\s*([A-Z][A-Z0-9]*(?:[/-][A-Z0-9.]+)+)\s*\)/.exec(title);
  return match ? match[1] : null;
}

/** The size of a machine as a name has it: "10.2", "37". */
const kwText = (kw: number) => String(Math.round(kw * 100) / 100);

/** "Commercial Heat Pump 37 kW", "EVI Heat Pump 37 kW"; just the size when no category is known. */
export function suggestedName(category: string | null, sizeKw: number | null): string {
  const kind = category ?? "Heat Pump";
  return sizeKw === null ? kind : `${kind} ${kwText(sizeKw)} kW`;
}

/**
 * The model code the company's commercial sheets follow, "ARC/PW/C/18" (the 10.2, 18 and 23 kW sheets carry it). Only for
 * commercial heat pumps with a size; the other kinds have no pattern known yet. It is offered, never filled in on its own.
 */
export function patternModelCode(category: string | null, sizeKw: number | null): string | null {
  if (category !== "Commercial Heat Pump" || sizeKw === null) return null;
  return `ARC/PW/C/${kwText(sizeKw)}`;
}

/** Reads the lines of a sheet's text (see pageLines) and the file's name. Never throws: what is missing is null and a warning. */
export function parseSpecSheet(lines: readonly string[], fileName: string): ParsedSheet {
  const clean = lines.map((l) => l.replace(/\s+/g, " ").trim()).filter((l) => l !== "");
  const warnings: string[] = [];
  if (clean.length === 0) warnings.push("No text could be read from this sheet; it may be a scan or a picture. Fill in the boxes by hand.");

  // The title is what comes before the table: up to the first row or the "PARTICULARS" heading.
  const firstRow = clean.findIndex((l) => isRowStart(l));
  const title = clean.slice(0, firstRow === -1 ? Math.min(2, clean.length) : firstRow).join(" ");
  const named = `${title} ${fileName}`;

  // Each row's value: the first one found for its label; a value that wrapped onto the line below is taken from there.
  // `understood` marks the lines that were read as part of a row, so that a row nobody taught the reader about is noticed.
  const cells = new Map<RowKey, string>();
  const understood = new Set<number>();
  for (let i = 0; i < clean.length; i++) {
    const row = ROWS.find((r) => r.label.test(clean[i]));
    if (!row) continue;
    understood.add(i);
    let value = cellValue(clean[i], row);
    if (value === "" && i + 1 < clean.length && !isRowStart(clean[i + 1])) {
      value = clean[i + 1];
      i++;
      understood.add(i);
    } else if (value !== "") {
      // A long value wraps: the defrosting cell "FOUR WAY VALVE REVERSE" goes on in the line "DEFROSTING", the test condition
      // goes on in the line below it. Such a line belongs to the row before it.
      while (i + 1 < clean.length) {
        const next = clean[i + 1];
        const repeatsLabel = row.label.test(next) && cellValue(next, row) === "";
        const goesOn = row.key === "testCondition" && !isRowStart(next) && !isFooter(next);
        if (!repeatsLabel && !goesOn) break;
        value = `${value} ${next}`;
        i++;
        understood.add(i);
      }
    }
    if (value !== "" && !cells.has(row.key)) cells.set(row.key, value);
  }
  const cell = (key: RowKey) => cells.get(key) ?? null;
  const number = (key: RowKey) => {
    const text = cell(key);
    return text === null ? null : cellNumber(text);
  };

  const capacityRead = number("capacity");
  const copRead = number("cop");
  const inputRead = number("input");
  const heatingCapacityKw = capacityRead && capacityRead.value > 0 ? capacityRead.value : null;
  const cop = copRead && copRead.value > 0 && copRead.value < 20 ? copRead.value : null;

  // The input power is the figure a PDF most often breaks ("1 8" for 18), so it is checked against capacity ÷ COP.
  let inputPowerKw: number | null = null;
  if (inputRead && inputRead.value > 0) {
    inputPowerKw = inputRead.value;
    const expected = heatingCapacityKw !== null && cop !== null ? heatingCapacityKw / cop : null;
    if (inputRead.repaired) {
      // "1 8" is 18, unless 1.8 is the figure that fits the capacity and the COP.
      const asDecimal = Number(inputRead.raw.replace(/\s+/, "."));
      if (expected !== null && Number.isFinite(asDecimal) && Math.abs(asDecimal - expected) < Math.abs(inputRead.value - expected)) {
        inputPowerKw = asDecimal;
      }
      warnings.push(`The input power is written “${inputRead.raw}” on the sheet and was read as ${plain(inputPowerKw)} kW. Check it.`);
    } else if (expected !== null && Math.abs(inputPowerKw - expected) / expected > 0.25) {
      warnings.push(
        `The input power ${plain(inputPowerKw)} kW does not fit the capacity and COP (about ${plain(Math.round(expected * 10) / 10)} kW). Check it.`,
      );
    }
  }

  const sizeKw = sizeFromText(title) ?? sizeFromText(fileName) ?? heatingCapacityKw;
  if (heatingCapacityKw === null) warnings.push("The heating capacity was not found on the sheet.");
  if (inputPowerKw === null) warnings.push("The input power was not found on the sheet.");
  if (cop === null) warnings.push("The COP was not found on the sheet.");
  if (heatingCapacityKw !== null && sizeKw !== null && Math.abs(heatingCapacityKw - sizeKw) / sizeKw > 0.1) {
    warnings.push(`The title says ${kwText(sizeKw)} kW but the heating capacity is ${plain(heatingCapacityKw)} kW.`);
  }

  const rangeText = cell("range");
  const range = rangeText === null ? null : operatingRange(rangeText);
  if (rangeText !== null && range === null) warnings.push(`The operating limits “${rangeText}” could not be read.`);
  if (rangeText === null) warnings.push("The outdoor operating limits were not found on the sheet.");

  const compressorKind = cell("compressor");
  const compressorCount = number("compressorQty")?.value ?? null;
  const compressor =
    compressorKind === null
      ? null
      : compressorCount !== null && compressorCount > 1
        ? `${tidy(compressorKind)} (${plain(compressorCount)} nos)`
        : tidy(compressorKind);

  // The rest of the table, each row as the text it will be in the specification.
  const measured = (key: RowKey, unit: string) => {
    const n = number(key);
    return n ? `${plain(n.value)} ${unit}` : null;
  };
  const supply = cell("supply") === null ? null : tidy(cell("supply") as string);
  const hotWater = number("hotWater");
  const hotWaterText = hotWater ? `${plain(hotWater.value)} L/h` : null;
  const flowText = measured("flow", "m³/h");
  const connection = cell("connection");
  const connectionRead = connection === null ? null : cellNumber(connection);
  let connectionText: string | null = null;
  if (connection !== null && connectionRead) {
    const extra = connection.replace(/^\s*[\d\s.]+/, "").trim().toLowerCase();
    connectionText = `${plain(connectionRead.value)} mm${extra ? ` ${extra}` : ""}`;
  }
  const sound = number("sound");
  const soundText = sound ? `≤ ${plain(sound.value)} dB(A)` : null;
  const maxWater = number("maxWater");
  const maxWaterText = maxWater ? `${plain(maxWater.value)}°C` : null;
  const weightText = measured("weight", "kg");
  const grossWeightText = measured("grossWeight", "kg");
  const [length, width, height] = (["length", "width", "height"] as const).map((k) => number(k)?.value ?? null);
  if (!cells.has("weight") && !cells.has("grossWeight")) warnings.push("The sheet has no net weight.");

  // The specification: every row of the table, in the order of the sheet, one "Label: value" a line. A blank cell has nothing
  // to say and is left out (the warning above tells the administrator, who can type it on the machine later).
  const specification: string[] = [];
  const addRow = (label: string, value: string | null) => {
    if (value !== null && value !== "") specification.push(`${label}: ${value}`);
  };
  const count = (key: RowKey) => {
    const n = number(key);
    return n ? plain(n.value) : null;
  };
  const phrase = (key: RowKey) => (cell(key) === null ? null : sentenceCase(tidy(cell(key) as string)));
  addRow("Heating capacity", heatingCapacityKw === null ? null : `${plain(heatingCapacityKw)} kW`);
  addRow("Power input", inputPowerKw === null ? null : `${plain(inputPowerKw)} kW`);
  addRow("COP", cop === null ? null : plain(cop));
  addRow("Power supply", supply);
  addRow("Hot water output", hotWaterText);
  addRow("Compressor type/brand", compressorKind === null ? null : tidy(compressorKind));
  addRow("Compressor quantity", count("compressorQty"));
  addRow("Fan type", phrase("fanType"));
  addRow("Fan quantity", count("fanQty"));
  addRow("Heat exchanger", phrase("exchanger"));
  addRow("Refrigerant", cell("refrigerant") === null ? null : tidy(cell("refrigerant") as string));
  addRow("Refrigerant control", phrase("refControl"));
  addRow("Defrosting", phrase("defrost"));
  addRow("Nominal water flow", flowText);
  addRow("Water connection", connectionText);
  addRow("Sound level", soundText);
  addRow("Maximum water temperature", maxWaterText);
  addRow("Outdoor temperature operating limit", range);
  addRow("Degree of protection", cell("protection") === null ? null : tidy(cell("protection") as string));
  addRow("Net weight", weightText);
  addRow("Gross weight", grossWeightText);
  addRow("Length", length === null ? null : `${plain(length)} mm`);
  addRow("Width", width === null ? null : `${plain(width)} mm`);
  addRow("Height", height === null ? null : `${plain(height)} mm`);
  addRow("Nominal test condition", cell("testCondition") === null ? null : testCondition(cell("testCondition") as string));

  // A row of the table that nobody taught this reader about is not lost quietly: it is named, so that it can be typed in.
  const noteAt = clean.findIndex((l, i) => i > Math.max(firstRow, 0) && /^note\b/i.test(l));
  const unknown = clean.filter(
    (l, i) =>
      firstRow !== -1 &&
      i > firstRow &&
      (noteAt === -1 || i < noteAt) &&
      !understood.has(i) &&
      !isRowStart(l) &&
      !isFooter(l),
  );
  if (unknown.length > 0) {
    warnings.push(`These lines of the sheet were not understood and are not in the specification: ${unknown.map((l) => `“${l}”`).join(", ")}.`);
  }

  return {
    title,
    sizeKw,
    modelCode: modelCodeFromTitle(title),
    category: categoryFromText(named),
    heatingCapacityKw,
    inputPowerKw,
    cop,
    refrigerant: cell("refrigerant") === null ? null : tidy(cell("refrigerant") as string),
    compressor,
    heatExchanger: cell("exchanger") === null ? null : tidy(cell("exchanger") as string),
    operatingRange: range,
    specification: specification.join("\n"),
    warnings,
  };
}

/* ---------------------------------------------------------------------------------------------------------------
 * The draft an administrator looks over
 * ------------------------------------------------------------------------------------------------------------- */

/** A machine about to be made from a sheet, as the boxes of the review table hold it: everything is text. */
export type Draft = {
  /** Tells the drafts apart (the file's position and name). */
  key: string;
  fileName: string;
  name: string;
  modelCode: string;
  category: string;
  capacity: string;
  input: string;
  cop: string;
  refrigerant: string;
  compressor: string;
  heatExchanger: string;
  operatingRange: string;
  description: string;
  /** Every row of the sheet, one "Label: value" a line; a quotation brings all of them under the machine's line. */
  specification: string;
  customerPrice: string;
  /** The size the machine is called by, kept to find a machine already in the catalog (not shown as a box). */
  sizeKw: number | null;
  /** What to do with the sheet: make a new machine, put the sheet on a machine that is already there, or leave it out. */
  action: "create" | "attach" | "skip";
  /** The machine the sheet goes to when the action is "attach". */
  attachToId: string;
  warnings: string[];
};

const text = (value: number | string | null) => (value === null ? "" : String(value));

/** The review table's starting point for a sheet: what it says, in boxes that can be changed. A new machine unless told otherwise. */
export function draftFromSheet(parsed: ParsedSheet, fileName: string, index: number): Draft {
  return {
    key: `${index}:${fileName}`,
    fileName,
    name: suggestedName(parsed.category, parsed.sizeKw),
    modelCode: parsed.modelCode ?? "",
    category: parsed.category ?? "",
    capacity: text(parsed.heatingCapacityKw),
    input: text(parsed.inputPowerKw),
    cop: text(parsed.cop),
    refrigerant: text(parsed.refrigerant),
    compressor: text(parsed.compressor),
    heatExchanger: text(parsed.heatExchanger),
    operatingRange: text(parsed.operatingRange),
    // The sheet's facts all go into the specification, so the description (the company's own words about the machine) starts empty.
    description: "",
    specification: parsed.specification,
    customerPrice: "",
    sizeKw: parsed.sizeKw,
    action: "create",
    attachToId: "",
    warnings: parsed.warnings,
  };
}

/** The part of a product the importer needs to find a machine that is already in the catalog. */
export type KnownProduct = {
  id: string;
  name: string;
  modelCode: string;
  category: string | null;
  heatingCapacityKw: number | null;
  isSparePart: boolean;
};

const sameKw = (a: number, b: number) => Math.abs(a - b) < 0.005;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The machines already in the catalog that this sheet may be for: the same category and the same size (the size in the
 * title, or the heating capacity). A machine of another category is never offered, because a 37 kW EVI machine and a 37 kW
 * commercial one have different sheets.
 */
export function matchingProducts(draft: Pick<Draft, "category" | "capacity" | "sizeKw">, known: readonly KnownProduct[]): KnownProduct[] {
  const capacity = Number(draft.capacity.replace(",", "."));
  const sizes = [draft.sizeKw, Number.isFinite(capacity) && capacity > 0 ? capacity : null].filter((s): s is number => s !== null);
  if (sizes.length === 0) return [];
  return known.filter(
    (p) =>
      !p.isSparePart &&
      p.heatingCapacityKw !== null &&
      same(p.category ?? "", draft.category) &&
      sizes.some((s) => sameKw(s, p.heatingCapacityKw as number)),
  );
}

/** A box's number: empty is "none" (null); a figure is a number; anything else is not a number (undefined). */
function boxNumber(value: string): number | null | undefined {
  const t = value.trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

/**
 * What stops a draft from being saved, in plain words; empty when it can go. A new machine needs a name and a model code
 * that no other machine (in the catalog or among the drafts being made) has, and its figures must be numbers. A sheet
 * for a machine already there needs that machine chosen.
 */
export function draftProblems(draft: Draft, all: readonly Draft[], known: readonly KnownProduct[]): string[] {
  if (draft.action === "skip") return [];
  if (draft.action === "attach") return draft.attachToId === "" ? ["Choose the machine this sheet belongs to."] : [];

  const problems: string[] = [];
  if (draft.name.trim() === "") problems.push("Give the machine a name.");
  const code = draft.modelCode.trim();
  if (code === "") problems.push("Give the machine a model code. The sheet does not have one.");
  else {
    if (known.some((p) => same(p.modelCode, code))) problems.push(`The model code ${code} is already used by a machine in the catalog.`);
    if (all.some((d) => d.key !== draft.key && d.action === "create" && same(d.modelCode, code))) {
      problems.push(`The model code ${code} is used by another sheet in this list.`);
    }
  }
  const figures: [string, string, boolean][] = [
    ["Heating capacity", draft.capacity, true],
    ["Input power", draft.input, true],
    ["COP", draft.cop, true],
    ["Customer price", draft.customerPrice, false],
  ];
  for (const [label, value, positive] of figures) {
    const n = boxNumber(value);
    if (n === undefined) problems.push(`${label} must be a number.`);
    else if (n !== null && (positive ? n <= 0 : n < 0)) problems.push(`${label} must be ${positive ? "more than" : "at least"} zero.`);
  }
  return problems;
}

/** The category to offer for a draft: the one its sheet names, as the company spells it, or "" when it has no such category. */
export function knownCategory(category: string | null, categories: readonly string[]): string {
  return category === null ? "" : (categories.find((c) => same(c, category)) ?? "");
}

/** What the server is asked to save for a draft that makes a new machine: every box turned into a value (blank is null). */
export type ProductInput = {
  name: string;
  modelCode: string;
  category: string | null;
  heatingCapacityKw: number | null;
  inputPowerKw: number | null;
  cop: number | null;
  refrigerant: string | null;
  compressor: string | null;
  heatExchanger: string | null;
  operatingRange: string | null;
  description: string | null;
  specification: string | null;
  customerPrice: number | null;
};

const orNull = (value: string) => (value.trim() === "" ? null : value.trim());

/** A draft as the values the server saves. Call it only for a draft without problems. */
export function productInputFromDraft(draft: Draft): ProductInput {
  return {
    name: draft.name.trim(),
    modelCode: draft.modelCode.trim(),
    category: orNull(draft.category),
    heatingCapacityKw: boxNumber(draft.capacity) ?? null,
    inputPowerKw: boxNumber(draft.input) ?? null,
    cop: boxNumber(draft.cop) ?? null,
    refrigerant: orNull(draft.refrigerant),
    compressor: orNull(draft.compressor),
    heatExchanger: orNull(draft.heatExchanger),
    operatingRange: orNull(draft.operatingRange),
    description: orNull(draft.description),
    specification: orNull(draft.specification),
    customerPrice: boxNumber(draft.customerPrice) ?? null,
  };
}
