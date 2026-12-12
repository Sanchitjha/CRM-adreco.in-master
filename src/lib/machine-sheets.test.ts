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
      { productId: "c47", name: "Commercial Heat Pump 47 kW", modelCode: "ARC/PW/C/47", isSparePart: false, fileName: null, hasSpecification: false },
      {
        productId: "c37",
        name: "Commercial Heat Pump 37 kW",
        modelCode: "ARC/PW/C/37",
        isSparePart: false,
        fileName: "37 KW Commercial Heat Pump.pdf",
        hasSpecification: false,
      },
    ]);
  });

  it("marks a spare part, so that a missing sheet is not made a fuss of", () => {
    expect(machineSheetStatuses(["s1"], products, new Map())).toEqual([
      { productId: "s1", name: "Scroll compressor", modelCode: "SP-COMP-1", isSparePart: true, fileName: null, hasSpecification: false },
    ]);
  });

  it("leaves out a machine that is no longer in the catalog", () => {
    expect(machineSheetStatuses(["gone", "c37"], products, new Map())).toHaveLength(1);
  });
});

describe("machineSheetStatuses, a machine that keeps its full specification", () => {
  const products = [
    { id: "c71", name: "Commercial Heat Pump 71 kW", modelCode: "ARC/PW/C/71", specification: "Heating capacity: 71 kW\nNet weight: 590 kg" },
    { id: "c88", name: "Commercial Heat Pump 88 kW", modelCode: "ARC/PW/C/88", specification: " \n " },
    { id: "s1", name: "Scroll compressor", modelCode: "SP-COMP-1", isSparePart: true, specification: "Weight: 3 kg" },
  ];

  it("is marked, so that a missing sheet file is no cause for a warning", () => {
    const [c71, c88, s1] = machineSheetStatuses(["c71", "c88", "s1"], products, new Map());
    expect(c71.hasSpecification).toBe(true);
    expect(c71.fileName).toBeNull();
    expect(c88.hasSpecification).toBe(false);
    expect(s1.hasSpecification).toBe(false);
  });
});
