import { describe, expect, it } from "vitest";
import { COMMERCIAL_MACHINES, DOMESTIC_MACHINES, EVI_MACHINES, builtinSpecificationText, type BuiltinMachine } from "@/lib/builtin-machines";
import {
  capacityChoices,
  circulationPumpRow,
  commissioningRow,
  controlPanelRow,
  heatPumpAccessoriesRow,
  heatPumpTypeOf,
  machineForSelection,
  pipeRow,
  plainHeatPumpRow,
  plumbingRow,
  pressurePumpRow,
  returnLinePumpRow,
  tankAccessoriesRow,
  tankRow,
  waterHeatingTankRow,
} from "@/lib/guided-items";
import { SELECTION_DEFAULTS } from "@/lib/selection-lists";
import { appendLine, type CatalogProduct, type QuoteRow } from "@/lib/quotation-lines";

/** A catalog product as the quotation form has it; the built-in machines are the real ones. */
function product(m: BuiltinMachine): CatalogProduct {
  return {
    id: m.id,
    name: m.name,
    modelCode: m.modelCode,
    category: m.category,
    series: null,
    isSparePart: false,
    customerPrice: null,
    heatingCapacityKw: m.heatingCapacityKw,
    specification: builtinSpecificationText(m),
    hasFullSpecification: true,
  };
}
const made = (id: string, name: string, category: string | null, kw: number | null, isSparePart = false): CatalogProduct => ({
  id,
  name,
  modelCode: id.toUpperCase(),
  category,
  isSparePart,
  customerPrice: null,
  heatingCapacityKw: kw,
});

const catalog: CatalogProduct[] = [
  ...[...DOMESTIC_MACHINES, ...COMMERCIAL_MACHINES, ...EVI_MACHINES].map(product),
  made("pool22", "Pool Heat Pump 22 kW", "Swimming Pool Heat Pump", 22),
  made("r68", "R290 Heat Pump 68 kW", "R 290 Heat Pump", 68),
  made("spare-evi", "EVI compressor 36 kW class", "EVI Heat Pump", 36, true),
  made("central", "Central heating system 52 kW", "Heat Pump Central Heating System", 52),
];

describe("heatPumpTypeOf", () => {
  it("tells the five types of the company's sheet by category and name", () => {
    expect(heatPumpTypeOf({ category: "Commercial Heat Pump", name: "Commercial Heat Pump 37 kW" })).toBe("COMMERCIAL");
    expect(heatPumpTypeOf({ category: "EVI Heat Pump", name: "EVI Heat Pump 53 kW" })).toBe("EVI");
    expect(heatPumpTypeOf({ category: "Domestic Heat Pump", name: "x" })).toBe("DOMESTIC");
    expect(heatPumpTypeOf({ category: "Swimming Pool Heat Pump", name: "x" })).toBe("POOL");
    expect(heatPumpTypeOf({ category: null, name: "Pool Heat Pump 22 kW" })).toBe("POOL");
    expect(heatPumpTypeOf({ category: "R 290 Heat Pump", name: "x" })).toBe("R290");
    expect(heatPumpTypeOf({ category: null, name: "R290 propane unit" })).toBe("R290");
    expect(heatPumpTypeOf({ category: null, name: "R-290 unit" })).toBe("R290");
  });

  it("puts EVI before commercial, and R 290 before both, because a machine can be called by more than one word", () => {
    expect(heatPumpTypeOf({ category: "Commercial Heat Pump", name: "EVI 30 kW" })).toBe("EVI");
    expect(heatPumpTypeOf({ category: "Commercial Heat Pump", name: "R290 30 kW" })).toBe("R290");
  });

  it("gives nothing for a central heating system, a part or an unknown category", () => {
    expect(heatPumpTypeOf({ category: "Heat Pump Central Heating System", name: "Central heating 52 kW" })).toBeNull();
    expect(heatPumpTypeOf({ category: null, name: "Thermostat" })).toBeNull();
    expect(heatPumpTypeOf({})).toBeNull();
  });
});

describe("machineForSelection", () => {
  const pick = (type: Parameters<typeof machineForSelection>[1], kw: number) => machineForSelection(catalog, type, kw)?.id ?? null;

  it("finds the machine of the type and size", () => {
    expect(pick("COMMERCIAL", 37)).toBe("builtin-commercial-37");
    expect(pick("EVI", 10)).toBe("builtin-evi-10");
    expect(pick("EVI", 53)).toBe("builtin-evi-53");
    expect(pick("EVI", 108)).toBe("builtin-evi-108");
    expect(pick("DOMESTIC", 5)).toBe("builtin-domestic-5");
    expect(pick("DOMESTIC", 7)).toBe("builtin-domestic-7");
    expect(pick("DOMESTIC", 10)).toBe("builtin-domestic-10");
    expect(pick("POOL", 22)).toBe("pool22");
    expect(pick("R290", 68)).toBe("r68");
  });

  it("finds the 10 kW of the list in the machine whose sheet says 10.2, and the 23 kW in the one whose sheet says 23.3", () => {
    expect(pick("COMMERCIAL", 10)).toBe("builtin-commercial-10-2");
    expect(pick("COMMERCIAL", 23)).toBe("builtin-commercial-23");
  });

  it("keeps the two machines of one size apart by their type: 172 kW is a commercial one and an EVI one", () => {
    expect(pick("COMMERCIAL", 172)).toBe("builtin-commercial-172");
    expect(pick("EVI", 172)).toBe("builtin-evi-172");
  });

  it("finds nothing when the catalog has no machine of that type and size", () => {
    expect(pick("EVI", 18)).toBeNull();
    expect(pick("COMMERCIAL", 36)).toBeNull(); // 37 is a kW away
    expect(pick("DOMESTIC", 3.5)).toBeNull();
    expect(pick("POOL", 11)).toBeNull();
  });

  it("never takes a spare part or a machine of another type", () => {
    expect(pick("EVI", 36)).toBe("builtin-evi-36");
    expect(machineForSelection([made("spare", "EVI 36", "EVI Heat Pump", 36, true)], "EVI", 36)).toBeNull();
    expect(pick("DOMESTIC", 22)).toBeNull();
  });

  it("takes the nearer of two machines that are both close", () => {
    const two = [made("a", "Commercial Heat Pump 10.2 kW", "Commercial Heat Pump", 10.2), made("b", "Commercial Heat Pump 10 kW", "Commercial Heat Pump", 10)];
    expect(machineForSelection(two, "COMMERCIAL", 10)?.id).toBe("b");
  });
});

describe("capacityChoices", () => {
  const labels = (choices: ReturnType<typeof capacityChoices>) => choices.map((c) => c.label);

  it("offers the company's list, smallest first, written in kW", () => {
    expect(labels(capacityChoices("DOMESTIC", ["10", "3.5", "7", "5"], []))).toEqual(["3.5 kW", "5 kW", "7 kW", "10 kW"]);
    expect(capacityChoices("DOMESTIC", ["3,5"], [])).toEqual([{ kw: 3.5, label: "3.5 kW" }]);
  });

  it("is the same list when the catalog's machines are the ones on it (10.2 is the list's 10, 23.3 the list's 23)", () => {
    const evi = capacityChoices("EVI", [...SELECTION_DEFAULTS.HP_CAP_EVI], catalog);
    expect(labels(evi)).toEqual(["10 kW", "18 kW", "36 kW", "53 kW", "86 kW", "108 kW", "172 kW"]);
    const commercial = capacityChoices("COMMERCIAL", [...SELECTION_DEFAULTS.HP_CAP_COMMERCIAL], catalog);
    expect(labels(commercial)).toEqual(["10 kW", "18 kW", "23 kW", "37 kW", "47 kW", "71 kW", "88 kW", "102 kW", "172 kW"]);
  });

  it("adds the size of a machine of the type that the list does not have, and leaves out machines of other types", () => {
    const extra = [...catalog, made("evi120", "EVI Heat Pump 120 kW", "EVI Heat Pump", 120)];
    expect(labels(capacityChoices("EVI", ["36", "53"], extra))).toEqual(["36 kW", "53 kW", "86 kW", "108 kW", "120 kW", "172 kW"]);
    expect(labels(capacityChoices("R290", [], catalog))).toEqual(["68 kW"]);
  });

  it("drops what is not a size and counts a size once", () => {
    expect(labels(capacityChoices("POOL", ["22", "22", "abc", "", "0", "-5"], []))).toEqual(["22 kW"]);
  });

  it("is empty when there is nothing on the list and no machine", () => {
    expect(capacityChoices("DOMESTIC", [], [])).toEqual([]);
  });
});

describe("plainHeatPumpRow, a size the catalog has no machine for yet", () => {
  it("uses the standard wording with the size and working temperature range, and starts without a price", () => {
    expect(plainHeatPumpRow("EVI", 18)).toEqual({
      description:
        "Supply of Hot Water Air source heat pump, Hot water system with microprocessor controller along with necessary accessories – Output: 18 kW, working Temperature -25°C to 43°C",
      quantity: "1",
      unitPrice: "",
    });
    expect(plainHeatPumpRow("DOMESTIC", 3.5).description).toContain("Output: 3.5 kW, working Temperature -7°C to 43°C");
  });

  it("is only the name for a swimming pool heat pump, which has no standard wording", () => {
    expect(plainHeatPumpRow("POOL", 22).description).toBe("Swimming Pool Heat Pump 22 kW");
  });
});

describe("tankRow", () => {
  it("makes the line and the rows in the order of the sheet: material, thickness, capacity, insulation, cladding", () => {
    const row = tankRow({
      moc: "SS 304",
      thickness: "3",
      capacity: "2000",
      insulation: ["LRB 50 mm", "Nitrile 19 mm"],
      cladding: "0.46 mm Aluminum Cladding",
    });
    expect(row.description).toBe("Tank – SS 304, 2000 litres");
    expect(row.specification?.split("\n")).toEqual([
      "MOC: SS 304",
      "Thickness: 3 mm",
      "Capacity: 2000 litres",
      "Insulation: LRB 50 mm, Nitrile 19 mm",
      "Cladding: 0.46 mm Aluminum Cladding",
    ]);
    expect(row.quantity).toBe("1");
    expect(row.unitPrice).toBe("");
  });

  it("leaves out what was not chosen, and keeps a size the user wrote with its own unit", () => {
    const row = tankRow({ moc: "MS", thickness: "", capacity: "1500 L", insulation: [], cladding: "" });
    expect(row.description).toBe("Tank – MS, 1500 L");
    expect(row.specification).toBe("MOC: MS\nCapacity: 1500 L");
  });

  it("gives all three insulations when three are chosen together", () => {
    expect(tankRow({ moc: "MS", thickness: "", capacity: "", insulation: ["LRB 50 mm", "Puff 50 mm", "Nitrile 25 mm"], cladding: "" }).specification).toBe(
      "MOC: MS\nInsulation: LRB 50 mm, Puff 50 mm, Nitrile 25 mm",
    );
  });

  it("is just the word Tank when nothing was chosen", () => {
    expect(tankRow({ moc: "", thickness: "", capacity: "", insulation: [], cladding: "" })).toMatchObject({ description: "Tank", specification: "" });
  });
});

describe("pipeRow", () => {
  it("makes the line and the rows in the order of the sheet: material, diameter, insulation, cladding, make", () => {
    const row = pipeRow({ moc: "CPVC", dia: "65", insulation: ["Nitrile 13 mm"], cladding: "0.38 mm Aluminum Cladding", make: "Supreme" });
    expect(row.description).toBe("Pipe – CPVC, Ø 65 mm");
    expect(row.specification?.split("\n")).toEqual([
      "MOC: CPVC",
      "Dia Ø: 65 mm",
      "Insulation: Nitrile 13 mm",
      "Cladding: 0.38 mm Aluminum Cladding",
      "Make: Supreme",
    ]);
  });

  it("leaves out what was not chosen", () => {
    expect(pipeRow({ moc: "PPR", dia: "", insulation: [], cladding: "", make: "Prince" })).toMatchObject({
      description: "Pipe – PPR",
      specification: "MOC: PPR\nMake: Prince",
    });
  });

  it("writes the diameter of a pipe whose material was not chosen", () => {
    expect(pipeRow({ moc: "", dia: "100", insulation: [], cladding: "", make: "" }).description).toBe("Pipe – Ø 100 mm");
  });
});

describe("appendLine", () => {
  const blank: QuoteRow = { description: "", quantity: "1", unitPrice: "" };
  const line: QuoteRow = { description: "Tank – MS", quantity: "1", unitPrice: "" };

  it("takes the place of the empty row a new quotation starts with", () => {
    expect(appendLine([blank], line)).toEqual([line]);
  });

  it("goes after the lines already there", () => {
    const first: QuoteRow = { description: "Heat pump", quantity: "1", unitPrice: "100" };
    expect(appendLine([first], line)).toEqual([first, line]);
    expect(appendLine([first, blank], line)).toEqual([first, line]);
  });

  it("does not replace a row that has a specification only", () => {
    const rows = [{ ...blank, specification: "A: b" }];
    expect(appendLine(rows, line)).toEqual([...rows, line]);
  });
});

describe("Water Heating System item builders", () => {
  it("builds a Water Heating tank line matching Adreco's proposal wording", () => {
    const row = waterHeatingTankRow({
      moc: "MS",
      dishThickness: "6",
      shellThickness: "6",
      manhole: "450 mm",
      portSize: "100 mm",
      testPressure: "4 kg/cm2",
      capacity: "7000",
      insulation: ["LRB 50 mm"],
      cladding: "0.46 mm Aluminum Cladding",
    });
    expect(row.description).toBe(
      "MS Pressurized Hot Water Tank with 2-Layer Epoxy, Thickness: 6 mm and 6 mm, Manhole: 450 mm, Port Size: 100 mm, Test Pressure: 4 kg/cm2, Capacity: 7000 liters, Onsite Insulation: LRB 50 mm and 0.46 mm Aluminum Cladding.",
    );
  });

  it("builds control panel, circulation pump, return line pump (with PT 100 wire), plumbing, pressure pump, and accessories lines", () => {
    expect(controlPanelRow({}).description).toContain("IP65 Double door Control panel (1 Unit)");
    expect(controlPanelRow({}).description).toContain("Parts Make: L&T");
    expect(circulationPumpRow({ make: "Grundfos", model: "CM 10-1", flow: "10000 LPH", head: "13.6 meter" }).description).toBe(
      "Primary Circulation Pump Make: Grundfos (CM 10-1), Flow: 10000 LPH @ 13.6 meter Head, SS 304 Impeller.",
    );
    expect(returnLinePumpRow({ make: "Grundfos", flow: "3000 LPH", head: "15 meter" }).description).toContain("including RTD sensor probe and PT 100 wire.");
    expect(plumbingRow({ moc: "CPVC", make: "Supreme" }).description).toContain("CPVC Plumbing material for Heat Pump and Tank Interconnection only");
    expect(
      pressurePumpRow({
        configKey: "2+1",
        make: "Grundfos",
        flow: "48000 LPH",
        head: "19 Meter",
        expansionTank: "Pressure Vessel 100 Liters (2 Nos.)",
        headerType: "SS 304",
        controls: ["Pressure Transmitter", "Pressure Switch"],
        drive: "VFD",
      }).description,
    ).toContain("2 Working & 1 standby Contains 3 Units of pump");
    expect(tankAccessoriesRow({ heaterKw: "6", units: "5 Units" }).description).toBe(
      "Compulsory Accessories of Tank: Temperature & Pressure Gauge, ARV, Back Up Heater: 6 kW x 5 Units with Thermostat.",
    );
    expect(heatPumpAccessoriesRow().description).toContain("Primary Circulation Pump: MS Stand & Anti-vibration Pad");
    expect(commissioningRow().description).toContain("installing, testing, commissioning, and supervision");
  });
});
