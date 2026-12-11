import { describe, expect, it } from "vitest";
import { machineSheetProductIds, machineSheetStatuses } from "./machine-sheets";

describe("machineSheetProductIds", () => {
  it("lists each machine once, in the order its first line comes", () => {
    expect(machineSheetProductIds([{ productId: "c47" }, { productId: "c37" }, { productId: "c47" }, { productId: "c18" }])).toEqual([
      "c47",
      "c37",
      "c18",
    ]);
  });

  it("leaves out lines typed by hand, which have no machine", () => {
    expect(machineSheetProductIds([{ productId: null }, { productId: "c37" }, {}, { productId: undefined }, { productId: "  " }])).toEqual(["c37"]);
  });

  it("is empty for a quotation with no machine on it", () => {
    expect(machineSheetProductIds([])).toEqual([]);
    expect(machineSheetProductIds([{ productId: null }])).toEqual([]);
  });
});

describe("machineSheetStatuses", () => {
  const products = [
    { id: "c37", name: "Commercial Heat Pump 37 kW", modelCode: "ARC/PW/C/37" },
    { id: "c47", name: "Commercial Heat Pump 47 kW", modelCode: "ARC/PW/C/47" },
    { id: "s1", name: "Scroll compressor", modelCode: "SP-COMP-1", isSparePart: true },
  ];

  it("says for each machine on the quotation whether its sheet will print", () => {
    const sheets = new Map([["c37", "37 KW Commercial Heat Pump.pdf"]]);
    expect(machineSheetStatuses(["c47", "c37"], products, sheets)).toEqual([
      { productId: "c47", name: "Commercial Heat Pump 47 kW", modelCode: "ARC/PW/C/47", isSparePart: false, fileName: null },
      {
        productId: "c37",
        name: "Commercial Heat Pump 37 kW",
        modelCode: "ARC/PW/C/37",
        isSparePart: false,
        fileName: "37 KW Commercial Heat Pump.pdf",
      },
    ]);
  });

  it("marks a spare part, so that a missing sheet is not made a fuss of", () => {
    expect(machineSheetStatuses(["s1"], products, new Map())).toEqual([
      { productId: "s1", name: "Scroll compressor", modelCode: "SP-COMP-1", isSparePart: true, fileName: null },
    ]);
  });

  it("leaves out a machine that is no longer in the catalog", () => {
    expect(machineSheetStatuses(["gone", "c37"], products, new Map())).toHaveLength(1);
  });
});
