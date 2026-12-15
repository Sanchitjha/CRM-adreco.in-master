import { describe, expect, it } from "vitest";
import { BUILTIN_MACHINES, COMMERCIAL_MACHINES, EVI_MACHINES, builtinSpecificationText, type BuiltinMachine } from "@/lib/builtin-machines";
import { buildSpecification, machineLineText } from "@/lib/product-spec";
import { addCatalogLine, machinesByCapacity, parseMachineQuery, type CatalogProduct } from "@/lib/quotation-lines";

const SIZES = [36, 53, 86, 108, 172];
const byKw = (kw: number): BuiltinMachine => {
  const machine = EVI_MACHINES.find((m) => m.sizeKw === kw);
  if (!machine) throw new Error(`no ${kw} kW EVI machine`);
  return machine;
};
const rowsOf = (m: BuiltinMachine) => [...m.specification];

function catalogProduct(m: BuiltinMachine): CatalogProduct {
  const source = {
    name: m.name,
    category: m.category,
    heatingCapacityKw: m.heatingCapacityKw,
    inputPowerKw: m.inputPowerKw,
    cop: m.cop,
    refrigerant: m.refrigerant,
    compressor: m.compressor,
    heatExchanger: m.heatExchanger,
    operatingRange: m.operatingRange,
    warrantyMonths: 24,
    specification: builtinSpecificationText(m),
  };
  return {
    id: m.id,
    name: m.name,
    modelCode: m.modelCode,
    category: m.category,
    series: null,
    isSparePart: false,
    customerPrice: null,
    heatingCapacityKw: m.heatingCapacityKw,
    line: machineLineText(source) ?? "",
    hasSheet: false,
    hasFullSpecification: true,
    specification: buildSpecification(source),
  };
}

describe("the company's built-in EVI heat pumps", () => {
  it("are the five of the sheets: 36, 53, 86, 108 and 172 kW", () => {
    expect(EVI_MACHINES.map((m) => m.sizeKw)).toEqual(SIZES);
    expect(EVI_MACHINES.map((m) => m.name)).toEqual(SIZES.map((kw) => `EVI Heat Pump ${kw} kW`));
    expect(EVI_MACHINES.every((m) => m.category === "EVI Heat Pump")).toBe(true);
  });

  it("are called EVI-<kW>, because their sheets print no model code and a code is required and unique", () => {
    expect(EVI_MACHINES.map((m) => m.modelCode)).toEqual(SIZES.map((kw) => `EVI-${kw}`));
    expect(EVI_MACHINES.some((m) => m.modelCodeOnSheet)).toBe(false);
  });

  it("do not clash with the other built-in machines (ids, codes, names), although 172 kW is both commercial and EVI", () => {
    // Nine commercial, five EVI, three domestic and the 10 kW EVI one.
    expect(BUILTIN_MACHINES).toHaveLength(18);
    expect(new Set(BUILTIN_MACHINES.map((m) => m.id)).size).toBe(18);
    expect(new Set(BUILTIN_MACHINES.map((m) => m.modelCode.toLowerCase())).size).toBe(18);
    expect(new Set(BUILTIN_MACHINES.map((m) => m.name.toLowerCase())).size).toBe(18);
    expect(COMMERCIAL_MACHINES.some((m) => m.sizeKw === 172)).toBe(true);
    expect(EVI_MACHINES.some((m) => m.sizeKw === 172)).toBe(true);
  });

  it("keep the figures of the sheets", () => {
    expect(EVI_MACHINES.map((m) => [m.heatingCapacityKw, m.inputPowerKw, m.cop])).toEqual([
      [36, 9.1, 3.9],
      [53, 12.8, 4.1],
      [86, 20.98, 4.1],
      [108, 26.34, 4.1],
      [172, 41.95, 4.1],
    ]);
  });

  it("work down to -25°C, which is what makes them EVI machines", () => {
    expect(EVI_MACHINES.every((m) => m.operatingRange === "-25°C to 43°C")).toBe(true);
    for (const m of EVI_MACHINES) expect(rowsOf(m)).toContain("Outdoor temperature operating limit: -25°C to 43°C");
  });

  it("carry every row of their sheet: 22 rows each", () => {
    const labels = [
      "Heating capacity", "Power input", "COP", "Power supply", "Compressor type/brand", "Compressor quantity", "Fan type",
      "Fan quantity", "Heat exchanger", "Refrigerant", "Refrigerant control", "Defrosting", "Nominal water flow", "Water connection",
      "Sound level", "Maximum water temperature", "Outdoor temperature operating limit", "Degree of protection", "Net weight",
      "Length", "Width", "Height",
    ];
    for (const m of EVI_MACHINES) {
      expect(rowsOf(m).map((r) => r.slice(0, r.indexOf(":"))), m.name).toEqual(labels);
    }
  });

  it("have the refrigerant with its charge, as the sheet writes it", () => {
    expect(EVI_MACHINES.map((m) => rowsOf(m).find((r) => r.startsWith("Refrigerant:")))).toEqual([
      "Refrigerant: R410A/2500g*2",
      "Refrigerant: R410A/7000g",
      "Refrigerant: R410A/6500g*2",
      "Refrigerant: R410A/7000g*2",
      "Refrigerant: R410A/7000g*4",
    ]);
  });

  it("have, for the 172 kW machine, what its sheet says (the flow is 29.58, written '29 .58' in its text)", () => {
    expect(rowsOf(byKw(172))).toEqual([
      "Heating capacity: 172 kW",
      "Power input: 41.95 kW",
      "COP: 4.1",
      "Power supply: 380V 3N~/50Hz",
      "Compressor type/brand: Copeland",
      "Compressor quantity: 4",
      "Fan type: Axial",
      "Fan quantity: 2",
      "Heat exchanger: Shell in Tube",
      "Refrigerant: R410A/7000g*4",
      "Refrigerant control: Electronic expansion valve",
      "Defrosting: Four way valve reverse defrosting",
      "Nominal water flow: 29.58 m³/h",
      "Water connection: 65 mm flange",
      "Sound level: ≤ 69 dB(A)",
      "Maximum water temperature: 60°C",
      "Outdoor temperature operating limit: -25°C to 43°C",
      "Degree of protection: IPX4",
      "Net weight: 1490 kg",
      "Length: 2400 mm",
      "Width: 1300 mm",
      "Height: 2350 mm",
    ]);
  });

  it("agree with their own rows, and have nothing of the company's address, phone numbers or mail in them", () => {
    for (const m of EVI_MACHINES) {
      const rows = rowsOf(m);
      expect(rows, m.name).toContain(`Heating capacity: ${m.heatingCapacityKw} kW`);
      expect(rows, m.name).toContain(`Power input: ${m.inputPowerKw} kW`);
      expect(rows, m.name).toContain(`COP: ${m.cop}`);
      expect(rows, m.name).toContain(`Refrigerant: ${m.refrigerant}`);
      for (const row of rows) {
        expect(row, `${m.name}: ${row}`).toMatch(/^[^:]+: \S.*$/);
        expect(row, `${m.name}: ${row}`).not.toMatch(/@|www\.|https?:|contact|plot #|\b\d{4}[- ]?\d{6,}\b/i);
      }
    }
  });
});

describe("a built-in EVI machine on a quotation", () => {
  const catalog = BUILTIN_MACHINES.map(catalogProduct);

  it("is added with the standard wording, its own working temperature and every row of its sheet", () => {
    const rows = addCatalogLine([], catalog.find((p) => p.id === "builtin-evi-53")!);
    expect(rows[0].description).toBe(
      "Supply of Hot Water Air source heat pump, Hot water system with microprocessor controller along with necessary accessories – Output: 53 kW, Input: 12.8 kW, working Temperature -25°C to 43°C",
    );
    expect(rows[0].specification?.split("\n")).toEqual([...rowsOf(byKw(53)), "Warranty: 24 months"]);
  });

  it("is found by its capacity: 36 and 53 give the EVI machine, 37 still gives only the commercial one", () => {
    const ask = (text: string) => {
      const q = parseMachineQuery(text);
      return machinesByCapacity(catalog, q!.kw, q!.words).map((p) => p.id);
    };
    expect(ask("36")).toEqual(["builtin-evi-36"]);
    expect(ask("53")).toEqual(["builtin-evi-53"]);
    expect(ask("37")).toEqual(["builtin-commercial-37"]);
    expect(ask("108")).toEqual(["builtin-evi-108"]);
  });

  it("is told from the commercial machine of the same size by the word EVI: 172 offers both, 172 EVI one", () => {
    const ask = (text: string) => {
      const q = parseMachineQuery(text);
      return machinesByCapacity(catalog, q!.kw, q!.words).map((p) => p.id);
    };
    expect(ask("172").sort()).toEqual(["builtin-commercial-172", "builtin-evi-172"]);
    expect(ask("172 EVI")).toEqual(["builtin-evi-172"]);
    expect(ask("172 commercial")).toEqual(["builtin-commercial-172"]);
  });
});
