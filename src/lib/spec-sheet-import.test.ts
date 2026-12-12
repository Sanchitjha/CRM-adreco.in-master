import { describe, expect, it } from "vitest";
import {
  categoryFromText,
  draftFromSheet,
  draftProblems,
  knownCategory,
  matchingProducts,
  pageLines,
  parseSpecSheet,
  patternModelCode,
  productInputFromDraft,
  sizeFromText,
  suggestedName,
  type Draft,
  type KnownProduct,
} from "@/lib/spec-sheet-import";

/*
 * The sheets below are made up, with the shape of the company's real ones (one "LABEL unit value" row to a line, a value
 * that wraps, a repeated label, gaps inside figures, a blank cell) but their own figures.
 */

/** A newer-style sheet: the title is one line without a model code; some cells are broken the way a PDF breaks them. */
const NEW_STYLE = [
  "TECHNICAL SPECIFICATION OF 55 KW COMMERCIAL HEAT PUMP",
  "PARTICULARS SPECIFITION",
  "PRODUCT PHOTO",
  "HEATING CAPACITY KW 55",
  "POWER INPUT KW 13.2",
  "COP 4.2",
  "POWER SUPPLY V/Ph/Hz",
  "380V 3N ～ /50Hz",
  "COMPRESSOR TYPE/BRAND N/A Copeland/GMCC",
  "COMPRESSOR QUANTITY N/A 2",
  "FAN TYPE N/A AXIAL",
  "FAN QUANTITY P c 2",
  "HEAT EXCHANGER Shell in Tube",
  "REFRIGERANT NA R410A",
  "REFRIGERANT CONTROL ELECTRONIC EXPANSION VALVE",
  "DEFROSTING N/A FOUR WAY VALVE REVERSE",
  "DEFROSTING",
  "NOMINAL WATER FLOW m3/h 9. 5",
  "WATER CONNECTION Mm 50 Flange",
  "SOUND LEVEL dB(A) ≦ 6 5",
  "MAXIMUM WATER TEMPERATURE °C 60",
  "OUTDOOR TEMPERATURE OPERATING LIMIT °C MIN: - 7 /MAX: +43",
  "DEGREE OF PROTECTION N/A IPX4",
  "NET WEIGHT Kg 480",
  "LENGTH M m 16 20",
  "WIDTH Mm 800",
  "HEIGHT M m 1150",
  "Note: Our continuous effort to improve the Heat Pump System may result in change in technical",
  "specification without prior notice.",
  "Adreco Engineering Pvt Ltd , Plot # 9 & 10",
];

/** An older-style sheet: a two-line title with the model code in brackets, "RATED POWER INPUT", the hot water output row. */
const OLD_STYLE = [
  "Technical Specifications: 12.5 kW Hot Water Commercial Heat Pump",
  "(ARC/PW/C/12.5)",
  "PARTICULARS SPECIFITION",
  "HEATING CAPACITY KW 12.7",
  "RATED POWER INPUT KW 3.1",
  "COP 4.1",
  "POWER SUPPLY V/Ph/Hz 380-400/3/50",
  "Hot water output, LPH Liter 270",
  "COMPRESSOR TYPE/BRAND N/A SCROLL/ GMCC/COPELAND",
  "COMPRESSOR QUANTITY PC 1",
  "HEAT EXCHANGER TUBE AND TUBE",
  "REFRIGERANT NA R410A",
  "NOMINAL WATER FLOW m3/h 2.2",
  "WATER CONNECTION Mm 25",
  "SOUND LEVEL dB(A) ≦ 56",
  "OUTDOOR TEMPERATURE OPERATING LIMIT °C MIN: -7/MAX: +43",
  "NET WEIGHT Kg",
  "LENGTH Mm 750",
  "WIDTH Mm 805",
  "HEIGHT Mm 1165",
];

describe("parseSpecSheet, a sheet with a one-line title", () => {
  const sheet = parseSpecSheet(NEW_STYLE, "55 KW Commercial Heat Pump.pdf");

  it("reads the machine's size, kind and figures", () => {
    expect(sheet.title).toBe("TECHNICAL SPECIFICATION OF 55 KW COMMERCIAL HEAT PUMP");
    expect(sheet.sizeKw).toBe(55);
    expect(sheet.category).toBe("Commercial Heat Pump");
    expect(sheet.modelCode).toBeNull();
    expect(sheet.heatingCapacityKw).toBe(55);
    expect(sheet.inputPowerKw).toBe(13.2);
    expect(sheet.cop).toBe(4.2);
  });

  it("reads the refrigerant, the compressor and its count, the heat exchanger and the operating range", () => {
    expect(sheet.refrigerant).toBe("R410A");
    expect(sheet.compressor).toBe("Copeland/GMCC (2 nos)");
    expect(sheet.heatExchanger).toBe("Shell in Tube");
    expect(sheet.operatingRange).toBe("-7°C to 43°C");
  });

  it("puts every row of the table in the specification, with the gaps inside figures closed and a wrapped value found", () => {
    expect(sheet.specification.split("\n")).toEqual([
      "Heating capacity: 55 kW",
      "Power input: 13.2 kW",
      "COP: 4.2",
      "Power supply: 380V 3N~/50Hz",
      "Compressor type/brand: Copeland/GMCC",
      "Compressor quantity: 2",
      "Fan type: Axial",
      "Fan quantity: 2",
      "Heat exchanger: Shell in Tube",
      "Refrigerant: R410A",
      "Refrigerant control: Electronic expansion valve",
      "Defrosting: Four way valve reverse defrosting",
      "Nominal water flow: 9.5 m³/h",
      "Water connection: 50 mm flange",
      "Sound level: ≤ 65 dB(A)",
      "Maximum water temperature: 60°C",
      "Outdoor temperature operating limit: -7°C to 43°C",
      "Degree of protection: IPX4",
      "Net weight: 480 kg",
      "Length: 1620 mm",
      "Width: 800 mm",
      "Height: 1150 mm",
    ]);
  });

  it("has nothing to warn about", () => {
    expect(sheet.warnings).toEqual([]);
  });
});

describe("parseSpecSheet, a sheet with the model code in a two-line title", () => {
  const sheet = parseSpecSheet(OLD_STYLE, "12.5 kW Commercial Heat Pump.pdf");

  it("takes the model code from the brackets and the size from the title", () => {
    expect(sheet.modelCode).toBe("ARC/PW/C/12.5");
    expect(sheet.sizeKw).toBe(12.5);
    expect(sheet.category).toBe("Commercial Heat Pump");
  });

  it("keeps the capacity the sheet states (12.7) apart from the size the machine is called by (12.5)", () => {
    expect(sheet.heatingCapacityKw).toBe(12.7);
    expect(sheet.inputPowerKw).toBe(3.1);
    expect(sheet.cop).toBe(4.1);
    expect(suggestedName(sheet.category, sheet.sizeKw)).toBe("Commercial Heat Pump 12.5 kW");
  });

  it("tidies the compressor brands and leaves the count out when there is one", () => {
    expect(sheet.compressor).toBe("SCROLL/GMCC/COPELAND");
    expect(sheet.heatExchanger).toBe("TUBE AND TUBE");
  });

  it("reads the hot water output and a power supply on the label's own line", () => {
    expect(sheet.specification).toContain("Power supply: 380-400/3/50");
    expect(sheet.specification).toContain("Hot water output: 270 L/h");
    expect(sheet.operatingRange).toBe("-7°C to 43°C");
  });

  it("warns about a blank net weight, which has no row, and keeps the length, width and height", () => {
    expect(sheet.warnings).toEqual(["The sheet has no net weight."]);
    expect(sheet.specification).toContain("Length: 750 mm");
    expect(sheet.specification).toContain("Width: 805 mm");
    expect(sheet.specification).toContain("Height: 1165 mm");
    expect(sheet.specification).not.toContain("Net weight");
  });
});

describe("parseSpecSheet, a broken input power", () => {
  const withInput = (value: string, capacity = "71", cop = "3.9") => [
    `TECHNICAL SPECIFICATION OF ${capacity} KW COMMERCIAL HEAT PUMP`,
    `HEATING CAPACITY KW ${capacity}`,
    `POWER INPUT KW ${value}`,
    `COP ${cop}`,
    "OUTDOOR TEMPERATURE OPERATING LIMIT °C MIN: -7/MAX: +43",
    "NET WEIGHT Kg 500",
  ];

  it("closes a gap in the figure, checks it against the capacity and the COP, and says so", () => {
    const sheet = parseSpecSheet(withInput("1 8"), "71.pdf");
    expect(sheet.inputPowerKw).toBe(18);
    expect(sheet.warnings).toEqual(["The input power is written “1 8” on the sheet and was read as 18 kW. Check it."]);
  });

  it("reads a figure whose point was lost as a decimal when that is the one that fits", () => {
    const sheet = parseSpecSheet(withInput("2 7", "10.2", "3.9"), "10.2 kW.pdf");
    expect(sheet.inputPowerKw).toBe(2.7);
    expect(sheet.warnings).toEqual(["The input power is written “2 7” on the sheet and was read as 2.7 kW. Check it."]);
  });

  it("warns when a clean input power does not fit the capacity and the COP", () => {
    const sheet = parseSpecSheet(withInput("30"), "71.pdf");
    expect(sheet.inputPowerKw).toBe(30);
    expect(sheet.warnings).toHaveLength(1);
    expect(sheet.warnings[0]).toContain("does not fit the capacity and COP");
  });

  it("does not warn about a figure that fits", () => {
    expect(parseSpecSheet(withInput("18"), "71.pdf").warnings).toEqual([]);
  });
});

describe("parseSpecSheet, what is missing", () => {
  it("never throws on an empty or a foreign page, and says what could not be found", () => {
    const empty = parseSpecSheet([], "scan.pdf");
    expect(empty.heatingCapacityKw).toBeNull();
    expect(empty.warnings[0]).toContain("No text could be read");

    const foreign = parseSpecSheet(["Invoice 123", "Total 4,500", "Thank you"], "invoice.pdf");
    expect(foreign.heatingCapacityKw).toBeNull();
    expect(foreign.inputPowerKw).toBeNull();
    expect(foreign.cop).toBeNull();
    expect(foreign.warnings).toEqual(
      expect.arrayContaining([
        "The heating capacity was not found on the sheet.",
        "The input power was not found on the sheet.",
        "The COP was not found on the sheet.",
        "The outdoor operating limits were not found on the sheet.",
      ]),
    );
  });

  it("falls back to the file name for the size, and to the capacity when neither says it", () => {
    const rows = ["HEATING CAPACITY KW 33", "POWER INPUT KW 7.5", "COP 4.4"];
    expect(parseSpecSheet(["Technical data", ...rows], "33 KW heat pump.pdf").sizeKw).toBe(33);
    expect(parseSpecSheet(["Technical data", ...rows], "sheet.pdf").sizeKw).toBe(33);
  });

  it("warns when the title and the capacity disagree", () => {
    const sheet = parseSpecSheet(["TECHNICAL SPECIFICATION OF 37 KW HEAT PUMP", "HEATING CAPACITY KW 47", "POWER INPUT KW 11", "COP 4.2"], "x.pdf");
    expect(sheet.warnings).toContain("The title says 37 kW but the heating capacity is 47 kW.");
  });

  it("does not take a copy of the label inside a value for a new row", () => {
    // "Copeland" starts with "cop" but is not the COP row.
    const sheet = parseSpecSheet(["COMPRESSOR TYPE/BRAND N/A Copeland", "COP 4.2"], "x.pdf");
    expect(sheet.compressor).toBe("Copeland");
    expect(sheet.cop).toBe(4.2);
  });
});

describe("the kind of machine and its size", () => {
  it("names the category from a title or a file name, EVI first", () => {
    expect(categoryFromText("TECHNICAL SPECIFICATION OF 37 KW COMMERCIAL HEAT PUMP")).toBe("Commercial Heat Pump");
    expect(categoryFromText("37 KW EVI Commercial Heat Pump.pdf")).toBe("EVI Heat Pump");
    expect(categoryFromText("7 kW Domestic heat pump")).toBe("Domestic Heat Pump");
    expect(categoryFromText("Swimming pool heat pump 21 kW")).toBe("Swimming Pool Heat Pump");
    expect(categoryFromText("Central heating heat pump")).toBe("Heat Pump Central Heating System");
    expect(categoryFromText("Technical data")).toBeNull();
    // A word that merely contains one of these is not it.
    expect(categoryFromText("Cesspool unit")).toBeNull();
  });

  it("reads the size from the first figure that has kW after it", () => {
    expect(sizeFromText("TECHNICAL SPECIFICATION OF 37 KW COMMERCIAL HEAT PUMP")).toBe(37);
    expect(sizeFromText("Technical Specifications: 10.2 kW Hot Water Commercial Heat Pump (ARC/PW/C/10.2)")).toBe(10.2);
    expect(sizeFromText("172KW")).toBe(172);
    expect(sizeFromText("3 kWh storage")).toBeNull();
    expect(sizeFromText("no figure")).toBeNull();
  });

  it("names a machine by its kind and size, and suggests the commercial code pattern only for commercial machines", () => {
    expect(suggestedName("Commercial Heat Pump", 37)).toBe("Commercial Heat Pump 37 kW");
    expect(suggestedName("EVI Heat Pump", 10.2)).toBe("EVI Heat Pump 10.2 kW");
    expect(suggestedName(null, 18)).toBe("Heat Pump 18 kW");
    expect(suggestedName("Commercial Heat Pump", null)).toBe("Commercial Heat Pump");
    expect(patternModelCode("Commercial Heat Pump", 37)).toBe("ARC/PW/C/37");
    expect(patternModelCode("Commercial Heat Pump", 10.2)).toBe("ARC/PW/C/10.2");
    expect(patternModelCode("EVI Heat Pump", 37)).toBeNull();
    expect(patternModelCode("Commercial Heat Pump", null)).toBeNull();
  });

  it("offers the sheet's category only when the company has it, spelled the company's way", () => {
    const company = ["Commercial Heat Pump", "evi heat pump"];
    expect(knownCategory("Commercial Heat Pump", company)).toBe("Commercial Heat Pump");
    expect(knownCategory("EVI Heat Pump", company)).toBe("evi heat pump");
    expect(knownCategory("Domestic Heat Pump", company)).toBe("");
    expect(knownCategory(null, company)).toBe("");
  });
});

describe("pageLines", () => {
  it("joins the pieces of one row left to right and puts the rows top to bottom", () => {
    const lines = pageLines([
      { x: 200, y: 500, text: "37" },
      { x: 20, y: 500.6, text: "HEATING CAPACITY" },
      { x: 150, y: 499.8, text: "KW" },
      { x: 20, y: 700, text: "Title" },
      { x: 20, y: 480, text: "POWER INPUT KW" },
      { x: 200, y: 480.2, text: "8.9" },
      { x: 10, y: 300, text: "   " },
    ]);
    expect(lines).toEqual(["Title", "HEATING CAPACITY KW 37", "POWER INPUT KW 8.9"]);
  });

  it("keeps rows apart that are a line height away, and survives an empty page", () => {
    expect(pageLines([{ x: 0, y: 100, text: "a" }, { x: 0, y: 90, text: "b" }])).toEqual(["a", "b"]);
    expect(pageLines([])).toEqual([]);
  });
});

describe("a draft from a sheet", () => {
  const sheet = parseSpecSheet(OLD_STYLE, "12.5 kW Commercial Heat Pump.pdf");

  it("starts as a new machine with the sheet's figures as text", () => {
    const draft = draftFromSheet(sheet, "12.5 kW Commercial Heat Pump.pdf", 3);
    expect(draft).toMatchObject({
      key: "3:12.5 kW Commercial Heat Pump.pdf",
      name: "Commercial Heat Pump 12.5 kW",
      modelCode: "ARC/PW/C/12.5",
      category: "Commercial Heat Pump",
      capacity: "12.7",
      input: "3.1",
      cop: "4.1",
      operatingRange: "-7°C to 43°C",
      refrigerant: "R410A",
      customerPrice: "",
      sizeKw: 12.5,
      action: "create",
      attachToId: "",
    });
    expect(draft.warnings).toEqual(["The sheet has no net weight."]);
  });

  it("becomes the values the server saves, a blank box being nothing", () => {
    const draft = { ...draftFromSheet(sheet, "x.pdf", 0), customerPrice: "  ", cop: "", name: "  Heater  " };
    expect(productInputFromDraft(draft)).toMatchObject({
      name: "Heater",
      modelCode: "ARC/PW/C/12.5",
      heatingCapacityKw: 12.7,
      inputPowerKw: 3.1,
      cop: null,
      customerPrice: null,
      compressor: "SCROLL/GMCC/COPELAND",
    });
    expect(productInputFromDraft({ ...draft, customerPrice: "6,85,000".replace(/,/g, ""), capacity: "12,5" })).toMatchObject({
      customerPrice: 685000,
      heatingCapacityKw: 12.5,
    });
  });
});

describe("what stops a draft", () => {
  const base = draftFromSheet(parseSpecSheet(OLD_STYLE, "a.pdf"), "a.pdf", 0);
  const known: KnownProduct[] = [
    { id: "k1", name: "Commercial Heat Pump 37 kW", modelCode: "ARC/PW/C/37", category: "Commercial Heat Pump", heatingCapacityKw: 37, isSparePart: false },
  ];
  const draft = (patch: Partial<Draft>): Draft => ({ ...base, ...patch });

  it("lets a complete new machine go", () => {
    expect(draftProblems(base, [base], known)).toEqual([]);
  });

  it("asks for a name and a model code", () => {
    expect(draftProblems(draft({ name: " " }), [base], known)).toEqual(["Give the machine a name."]);
    expect(draftProblems(draft({ modelCode: "" }), [base], known)).toEqual(["Give the machine a model code. The sheet does not have one."]);
  });

  it("refuses a model code that the catalog or another sheet in the list already has, whatever its capitals", () => {
    expect(draftProblems(draft({ modelCode: "arc/pw/c/37" }), [base], known)).toEqual([
      "The model code arc/pw/c/37 is already used by a machine in the catalog.",
    ]);
    const other = draft({ key: "other", modelCode: "arc/pw/c/12.5" });
    expect(draftProblems(base, [base, other], known)).toEqual(["The model code ARC/PW/C/12.5 is used by another sheet in this list."]);
    // A sheet that is left out, or goes onto a machine, does not take a code.
    expect(draftProblems(base, [base, { ...other, action: "skip" }], known)).toEqual([]);
    expect(draftProblems(base, [base, { ...other, action: "attach", attachToId: "k1" }], known)).toEqual([]);
  });

  it("wants figures to be numbers, more than zero, and the price not below zero", () => {
    expect(draftProblems(draft({ capacity: "big" }), [base], known)).toEqual(["Heating capacity must be a number."]);
    expect(draftProblems(draft({ input: "0" }), [base], known)).toEqual(["Input power must be more than zero."]);
    expect(draftProblems(draft({ cop: "-4" }), [base], known)).toEqual(["COP must be more than zero."]);
    expect(draftProblems(draft({ customerPrice: "-1" }), [base], known)).toEqual(["Customer price must be at least zero."]);
    expect(draftProblems(draft({ capacity: "", input: "", cop: "", customerPrice: "" }), [base], known)).toEqual([]);
  });

  it("asks which machine a sheet goes to, and has no complaint about one that is left out", () => {
    expect(draftProblems(draft({ action: "attach" }), [base], known)).toEqual(["Choose the machine this sheet belongs to."]);
    expect(draftProblems(draft({ action: "attach", attachToId: "k1" }), [base], known)).toEqual([]);
    expect(draftProblems(draft({ action: "skip", name: "", modelCode: "" }), [base], known)).toEqual([]);
  });
});

describe("a machine that is already in the catalog", () => {
  const product = (id: string, category: string | null, kw: number | null, spare = false): KnownProduct => ({
    id,
    name: `Machine ${id}`,
    modelCode: id.toUpperCase(),
    category,
    heatingCapacityKw: kw,
    isSparePart: spare,
  });
  const known = [
    product("c37", "Commercial Heat Pump", 37),
    product("e37", "EVI Heat Pump", 37),
    product("c23", "Commercial Heat Pump", 23.3),
    product("spare", "Commercial Heat Pump", 37, true),
    product("none", "Commercial Heat Pump", null),
  ];
  const ask = (category: string, capacity: string, sizeKw: number | null) => matchingProducts({ category, capacity, sizeKw }, known).map((p) => p.id);

  it("is offered when the kind and the size agree", () => {
    expect(ask("Commercial Heat Pump", "37", 37)).toEqual(["c37"]);
    expect(ask("EVI Heat Pump", "37", 37)).toEqual(["e37"]);
  });

  it("is found by the size in the title as well as by the capacity on the sheet", () => {
    expect(ask("Commercial Heat Pump", "23.3", 23)).toEqual(["c23"]);
    expect(ask("Commercial Heat Pump", "", 23.3)).toEqual(["c23"]);
    expect(ask("Commercial Heat Pump", "23", null)).toEqual([]);
  });

  it("is never a spare part, a machine of another kind, or a different size", () => {
    expect(ask("Domestic Heat Pump", "37", 37)).toEqual([]);
    expect(ask("commercial heat pump", "47", 47)).toEqual([]);
    expect(ask("Commercial Heat Pump", "", null)).toEqual([]);
  });
});
