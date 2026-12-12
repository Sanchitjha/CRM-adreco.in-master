import { describe, expect, it } from "vitest";
import { draftFromSheet, parseSpecSheet, productInputFromDraft } from "@/lib/spec-sheet-import";

/*
 * Every row of a sheet's table must end up in the machine's specification (a quotation brings all of them), so these sheets
 * are made up with every kind of row the company's sheets have: the fan, the refrigerant control, a defrosting cell that wraps
 * onto a second line, a test condition that wraps too, a blank cell, and the footer under the table.
 */

/** A sheet like the company's current ones, with its footer, a note that runs over two lines and a blank net weight. */
const FULL = [
  "TECHNICAL SPECIFICATION OF 60 KW COMMERCIAL HEAT PUMP",
  "PARTICULARS SPECIFITION",
  "PRODUCT PHOTO",
  "HEATING CAPACITY KW 60",
  "POWER INPUT KW 14.5",
  "COP 4.1",
  "POWER SUPPLY V/Ph/Hz",
  "380V 3N ～ /50Hz",
  "COMPRESSOR TYPE/BRAND N/A Copeland",
  "COMPRESSOR QUANTITY N/A 2",
  "FAN TYPE N/A AXIAL",
  "FAN QUANTITY P c 2",
  "HEAT EXCHANGER Shell in Tube",
  "REFRIGERANT NA R410A",
  "REFRIGERANT CONTROL ELECTRONIC EXPANSION VALVE",
  "DEFROSTING N/A FOUR WAY VALVE REVERSE",
  "DEFROSTING",
  "NOMINAL WATER FLOW m3/h 10. 3",
  "WATER CONNECTION Mm 50",
  "SOUND LEVEL dB(A) ≦ 6 6",
  "MAXIMUM WATER TEMPERATURE °C 60",
  "OUTDOOR TEMPERATURE OPERATING LIMIT °C MIN: - 7 /MAX: +43",
  "DEGREE OF PROTECTION N/A IPX4",
  "NET WEIGHT Kg",
  "LENGTH M m 16 10",
  "WIDTH Mm 900",
  "HEIGHT M m 1200",
  "Note: Our continuous effort to improve the Heat Pump System may result in change in technical",
  "specification without prior notice.",
  "Nominal Test Condition: Dry bulb temperature 20 ℃ , Wet bulb temperature 15 ℃ , Inlet water temperature 15",
  "℃ , Outlet water temperature 55 ℃ .",
  "……………………………………………………………",
  "Adreco Engineering Pvt Ltd , Plot # 9 & 10, Made Up Industrial Area",
  "Contact: 0000-000000, info@example.test, www.example.test",
  "1",
];

describe("parseSpecSheet, the specification", () => {
  const sheet = parseSpecSheet(FULL, "60 KW Commercial Heat Pump.pdf");

  it("has a line for every row of the table, in the order of the sheet, with the gaps in figures closed", () => {
    expect(sheet.specification.split("\n")).toEqual([
      "Heating capacity: 60 kW",
      "Power input: 14.5 kW",
      "COP: 4.1",
      "Power supply: 380V 3N~/50Hz",
      "Compressor type/brand: Copeland",
      "Compressor quantity: 2",
      "Fan type: Axial",
      "Fan quantity: 2",
      "Heat exchanger: Shell in Tube",
      "Refrigerant: R410A",
      "Refrigerant control: Electronic expansion valve",
      "Defrosting: Four way valve reverse defrosting",
      "Nominal water flow: 10.3 m³/h",
      "Water connection: 50 mm",
      "Sound level: ≤ 66 dB(A)",
      "Maximum water temperature: 60°C",
      "Outdoor temperature operating limit: -7°C to 43°C",
      "Degree of protection: IPX4",
      "Length: 1610 mm",
      "Width: 900 mm",
      "Height: 1200 mm",
      "Nominal test condition: Dry bulb temperature 20 °C, Wet bulb temperature 15 °C, Inlet water temperature 15 °C, Outlet water temperature 55 °C",
    ]);
  });

  it("joins a defrosting cell that wrapped onto a second line into one row, not two", () => {
    expect(sheet.specification.match(/^Defrosting:/gm)).toHaveLength(1);
    expect(sheet.specification).toContain("Defrosting: Four way valve reverse defrosting");
  });

  it("leaves a blank cell out (there is nothing to say) and says so in a warning", () => {
    expect(sheet.specification).not.toMatch(/net weight/i);
    expect(sheet.warnings).toEqual(["The sheet has no net weight."]);
  });

  it("keeps the company's address, phone and mail line, the note and the page number out of it", () => {
    expect(sheet.specification).not.toMatch(/adreco engineering|contact|@|www\.|note|continuous effort|^1$/im);
  });

  it("writes capitals as a sentence, but never spoils a code or a brand list", () => {
    const sentence = parseSpecSheet(
      [
        "TECHNICAL SPECIFICATION OF 20 KW COMMERCIAL HEAT PUMP",
        "PARTICULARS",
        "HEATING CAPACITY KW 20",
        "COMPRESSOR TYPE/BRAND N/A SCROLL/ GMCC/COPELAND",
        "FAN TYPE N/A AXIAL",
        "HEAT EXCHANGER TUBE AND TUBE",
        "REFRIGERANT NA R410A",
        "DEGREE OF PROTECTION N/A IPX4",
      ],
      "20.pdf",
    );
    const rows = sentence.specification.split("\n");
    expect(rows).toContain("Compressor type/brand: SCROLL/GMCC/COPELAND");
    expect(rows).toContain("Fan type: Axial");
    expect(rows).toContain("Heat exchanger: Tube and tube");
    expect(rows).toContain("Refrigerant: R410A");
    expect(rows).toContain("Degree of protection: IPX4");
  });

  it("has the hot water output row where the sheet has it", () => {
    const rows = parseSpecSheet(
      ["Technical Specifications: 23 kW Hot Water Heat Pump (ARC/PW/C/23)", "PARTICULARS", "HEATING CAPACITY KW 23.3", "POWER SUPPLY V/Ph/Hz 380-400/3/50", "Hot water output, LPH Liter 485"],
      "23.pdf",
    ).specification.split("\n");
    expect(rows).toEqual(["Heating capacity: 23.3 kW", "Power supply: 380-400/3/50", "Hot water output: 485 L/h"]);
  });
});

describe("parseSpecSheet, a row nobody taught the reader about", () => {
  const withOddRow = [
    "TECHNICAL SPECIFICATION OF 30 KW COMMERCIAL HEAT PUMP",
    "PARTICULARS SPECIFITION",
    "HEATING CAPACITY KW 30",
    "POWER INPUT KW 7.2",
    "COP 4.2",
    "STRANGE NEW ROW KG 5",
    "OUTDOOR TEMPERATURE OPERATING LIMIT °C MIN: -7/MAX: +43",
    "NET WEIGHT Kg 200",
    "Note: Our continuous effort to improve the Heat Pump System may result in change in technical",
    "specification without prior notice.",
  ];

  it("is named in a warning instead of being dropped quietly", () => {
    const sheet = parseSpecSheet(withOddRow, "30.pdf");
    expect(sheet.warnings).toEqual(["These lines of the sheet were not understood and are not in the specification: “STRANGE NEW ROW KG 5”."]);
    expect(sheet.specification).toContain("Net weight: 200 kg");
  });

  it("is not reported for the words of the note, the footer or the wrapped cells", () => {
    expect(parseSpecSheet(FULL, "60.pdf").warnings.join(" ")).not.toMatch(/not understood/);
  });
});

describe("a draft made from a sheet", () => {
  const draft = draftFromSheet(parseSpecSheet(FULL, "60 KW Commercial Heat Pump.pdf"), "60 KW Commercial Heat Pump.pdf", 0);

  it("carries every row of the sheet as its specification and starts with an empty description", () => {
    expect(draft.specification.split("\n")).toHaveLength(22);
    expect(draft.specification.startsWith("Heating capacity: 60 kW")).toBe(true);
    expect(draft.description).toBe("");
  });

  it("is saved with the specification, and a specification cleared in the review is saved as none", () => {
    expect(productInputFromDraft(draft).specification).toBe(draft.specification);
    expect(productInputFromDraft(draft).description).toBeNull();
    expect(productInputFromDraft({ ...draft, specification: "  \n " }).specification).toBeNull();
  });
});
