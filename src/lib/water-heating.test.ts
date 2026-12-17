import { describe, expect, it } from "vitest";
import {
  DEFAULT_SYSTEM_TYPE,
  SYSTEM_TYPES,
  arrangeWaterHeatingRows,
  controlPanelRow,
  hasInstallationLine,
  heatPumpAccessoriesRow,
  hydroPneumaticRow,
  insulationText,
  installationRow,
  isSystemType,
  naturalJoin,
  parsePumpModel,
  plumbingRow,
  primaryPumpRow,
  pumpArrangement,
  pumpFlows,
  pumpHeads,
  pumpModels,
  returnLinePumpRow,
  startingWaterHeatingRows,
  tankAccessoriesRow,
  waterHeatingRank,
  waterHeatingTankRow,
} from "@/lib/water-heating";
import { WATER_HEATING_DEFAULTS } from "@/lib/selection-lists";
import type { CatalogProduct, QuoteRow } from "@/lib/quotation-lines";

/*
 * The lines of a water heating quotation, in the words of the company's sample quotation ("Water Heating System CRM"), which the
 * expected texts below are copied from.
 */

describe("the two kinds of quotation", () => {
  it("are water heating and space heating, and an old quotation is a water heating one", () => {
    expect(SYSTEM_TYPES.map((t) => t.key)).toEqual(["WATER_HEATING", "SPACE_HEATING"]);
    expect(SYSTEM_TYPES.map((t) => t.label)).toEqual(["Water Heating System", "Space Heating System"]);
    expect(DEFAULT_SYSTEM_TYPE).toBe("WATER_HEATING");
    expect(isSystemType("SPACE_HEATING")).toBe(true);
    expect(isSystemType("HEATING")).toBe(false);
    expect(isSystemType(undefined)).toBe(false);
  });
});

describe("naturalJoin", () => {
  it("says one, two or more things the way a sentence does", () => {
    expect(naturalJoin([])).toBe("");
    expect(naturalJoin(["a"])).toBe("a");
    expect(naturalJoin(["a", "b"])).toBe("a and b");
    expect(naturalJoin(["a", "b", "c"])).toBe("a, b and c");
    expect(naturalJoin(["a", " ", "c"])).toBe("a and c");
  });
});

describe("the tank line", () => {
  const base = {
    moc: "MS",
    dishThickness: "6",
    shellThickness: "6",
    testPressure: "4 kg/cm2",
    capacity: "7000",
    insulation: ["LRB 50 mm"],
    cladding: "0.46 mm Aluminum Cladding",
  };

  it("is the sample quotation's line for an MS tank (the Excel's: dish 6 mm, shell 5 mm)", () => {
    expect(waterHeatingTankRow({ ...base, shellThickness: "5" })).toEqual({
      description:
        "MS Pressurized Hot Water Tank with 2-Layer Epoxy, Thickness: 6 mm Dish and 5 mm Shell, Manhole: 450 mm, Port Size: 100 mm, Test Pressure: 4 Kg/ Cm2, Capacity: 7000 liters, Onsite Insulation: 50 mm Rockwool and 0.46 mm Aluminum cladding.",
      quantity: "1",
      unitPrice: "",
    });
  });

  it("has no epoxy on a stainless tank, and takes two or three insulations together", () => {
    const text = waterHeatingTankRow({ ...base, moc: "SS 304", insulation: ["LRB 50 mm", "Nitrile 19 mm"] }).description;
    expect(text.startsWith("SS 304 Pressurized Hot Water Tank, Thickness")).toBe(true);
    expect(text).not.toMatch(/epoxy/i);
    expect(text).toContain("Onsite Insulation: 50 mm Rockwool, 19 mm Nitrile and 0.46 mm Aluminum cladding.");
    expect(waterHeatingTankRow({ ...base, moc: "SS 316" }).description.startsWith("SS 316 Pressurized Hot Water Tank, Thickness")).toBe(true);
  });

  it("has the same manhole and port on every tank, and takes a different thickness for the dish and the shell", () => {
    const text = waterHeatingTankRow({ ...base, dishThickness: "8", shellThickness: "6" }).description;
    expect(text).toContain("Thickness: 8 mm Dish and 6 mm Shell, Manhole: 450 mm, Port Size: 100 mm");
  });

  it("leaves out what was not given, never writing an empty label", () => {
    const text = waterHeatingTankRow({ moc: "MS", dishThickness: "", shellThickness: "", testPressure: "", capacity: "", insulation: [], cladding: "" }).description;
    expect(text).toBe("MS Pressurized Hot Water Tank with 2-Layer Epoxy, Manhole: 450 mm, Port Size: 100 mm.");
    expect(text).not.toMatch(/:\s*(?:,|\.|$)/);
  });

  it("keeps a thickness or capacity typed with its own unit as typed", () => {
    const text = waterHeatingTankRow({ ...base, dishThickness: "6 mm", capacity: "5000 litres" }).description;
    expect(text).toContain("Thickness: 6 mm Dish and 6 mm Shell");
    expect(text).toContain("Capacity: 5000 litres");
  });
});

describe("the fixed lines", () => {
  it("are the control panel, the plumbing, the accessories and the installation, word for word", () => {
    expect(controlPanelRow().description).toBe(
      "IP65 Double door Control panel (1 Unit) with Main Incomer, Heat Pump Contactor, Voltage Relay, Indicator, Selector Switch, Inter-Connection with Electrical wires with Thimbles, Cable Glands, Ferrules, Outer PVC pipe (6 -10 Kg/cm2) etc. and all necessary accessories Parts Make: L&T",
    );
    expect(controlPanelRow("Siemens").description.endsWith("Parts Make: Siemens")).toBe(true);
    expect(controlPanelRow("").description.endsWith("necessary accessories")).toBe(true);
    expect(plumbingRow().description).toBe(
      "CPVC Plumbing material for Heat Pump and Tank Interconnection only. Brass fittings, Union, Y strainer, Ball valve, Nitrile insulation Make: Supreme",
    );
    expect(heatPumpAccessoriesRow().description).toBe("Accessories for Heat pump & Circulation Pump: MS Stand & Anti-vibration Pad.");
    expect(installationRow().description).toBe("Charges for installing, testing, commissioning, and supervision of Heat Pump");
  });

  it("are one of each, with no price", () => {
    for (const r of [controlPanelRow(), plumbingRow(), heatPumpAccessoriesRow(), installationRow()]) {
      expect(r.quantity).toBe("1");
      expect(r.unitPrice).toBe("");
    }
  });
});

describe("the pumps", () => {
  it("make the primary circulation pump line of the sample quotation", () => {
    expect(primaryPumpRow({ make: "Grundfos", flow: "10000", head: "10" }).description).toBe(
      "Primary Circulation Pump Make: Grundfos, Flow: 10000 LPH @ 10 Meter Head, SS 304 Impeller.",
    );
  });

  it("make the return line pump line of the sample quotation, with its automation", () => {
    expect(returnLinePumpRow({ make: "Grundfos", flow: "3000 LPH", head: "15" }).description).toBe(
      "Hot water Return Line Pump with Anti-vibration Mat, MS Stand, Make: Grundfos, Flow: 3000 LPH @ 15-meter Head SS 304 Impeller. Automation: PLC based Control Panel with Overload protection, Temperature and Timer controls including RTD sensor probe and PT 100 wire.",
    );
  });

  it("say the head as a figure, however it was typed", () => {
    for (const head of ["15", "15 meter", "15-meter", "15 m", "15 Meter Head"]) {
      expect(primaryPumpRow({ make: "CNP", flow: "5000", head }).description, head).toContain("@ 15 Meter Head");
    }
  });

  it("copes with a flow or a head that was not given", () => {
    expect(primaryPumpRow({ make: "Lubi", flow: "5000", head: "" }).description).toBe("Primary Circulation Pump Make: Lubi, Flow: 5000 LPH, SS 304 Impeller.");
    expect(primaryPumpRow({ make: "Lubi", flow: "", head: "12" }).description).toBe("Primary Circulation Pump Make: Lubi, Head: 12 Meter, SS 304 Impeller.");
    expect(primaryPumpRow({ make: "", flow: "", head: "" }).description).toBe("Primary Circulation Pump, SS 304 Impeller.");
  });
});

describe("the circulation pump models", () => {
  it("are read from the pick-list: the model, its flow and its head", () => {
    expect(parsePumpModel("CM 10-1: 10000 LPH @ 13.6 meter")).toEqual({ model: "CM 10-1", flow: "10000", head: "13.6", text: "CM 10-1: 10000 LPH @ 13.6 meter" });
    expect(parsePumpModel("CM 10-2: 10000 LPH @ 27 meter")?.head).toBe("27");
    expect(parsePumpModel("CM 3-2")).toBeNull();
    expect(parsePumpModel("")).toBeNull();
  });

  it("are the ten of the company's sheet, each with a flow and a head", () => {
    const models = pumpModels(WATER_HEATING_DEFAULTS.PUMP_MODEL);
    expect(models).toHaveLength(10);
    expect(models.map((m) => [m.model, m.flow, m.head])).toEqual([
      ["CM 3-2", "3000", "13.5"],
      ["CM 3-3", "3000", "20.6"],
      ["CM 5-2", "5000", "14.8"],
      ["CM 5-3", "5000", "22.7"],
      ["CM 10-1", "10000", "13.6"],
      ["CM 10-2", "10000", "27"],
      ["CM 15-1", "17000", "14.7"],
      ["CM 15-2", "17000", "29.6"],
      ["CM 25-1", "22000", "16.1"],
      ["CM 25-2", "22000", "32.6"],
    ]);
  });

  it("have five flows to choose from, smallest first", () => {
    expect(pumpFlows(pumpModels(WATER_HEATING_DEFAULTS.PUMP_MODEL))).toEqual(["3000", "5000", "10000", "17000", "22000"]);
  });
});

describe("the pressure pump (hydro pneumatic) line", () => {
  const sample = {
    make: "Grundfos",
    arrangement: "2 Working + 1 Standby",
    flow: "48000",
    head: "19",
    motorKw: "2.2",
    vessel: "100 Liters (2 Nos.)",
    header: "",
    controls: ["Pressure Transmitter", "Pressure Switch"],
    drive: "VFD",
  };

  it("says how many pumps work and stand by, and how many there are in all", () => {
    expect(pumpArrangement("2 Working + 1 Standby")).toEqual({ words: "2 Working & 1 standby", units: 3 });
    expect(pumpArrangement("1 Working + 1 Standby")).toEqual({ words: "1 Working & 1 standby", units: 2 });
    expect(pumpArrangement("3 working and 1 stand by")).toEqual({ words: "3 Working & 1 standby", units: 4 });
    expect(pumpArrangement("Twin pumps")).toEqual({ words: "Twin pumps", units: null });
  });

  it("is the sample quotation's line for its own choices", () => {
    expect(hydroPneumaticRow(sample).description).toBe(
      "Grundfos Hydro Pneumatic System, Hydro Multi S2 Vertical Pumps, 2 Working & 1 standby Contains 3 Units of pump on an Anti-Skid Platform with Common Suction and Discharge, Header - Ball Valve – NRV - Pressure Transmitter, Pressure Switch, Control Panel: PLC based Controls with VFD, Overload and Dry run protection and along with cascade and bypass option, Flow Rate: 48000 LPH @ 19 Meter Head Each Pump, 3 ph-50Hz - 2.2 kW, Base Cast Iron Casting, Impeller SS 304, Pressure Vessel 100 Liters (2 Nos.)",
    );
  });

  it("changes with the choices: the header, one pump on standby, a fixed speed drive, another make", () => {
    const text = hydroPneumaticRow({ ...sample, make: "CNP", arrangement: "1 Working + 1 Standby", header: "SS 304", controls: ["Pressure Switch"], drive: "Fixed Speed" }).description;
    expect(text.startsWith("CNP Hydro Pneumatic System, Vertical Pumps, 1 Working & 1 standby Contains 2 Units of pump on an Anti-Skid Platform")).toBe(true);
    expect(text).not.toContain("Hydro Multi S2");
    expect(text).toContain("Header Type SS 304 - Ball Valve – NRV - Pressure Switch,");
    expect(text).toContain("Control Panel: PLC based Controls (Fixed Speed), Overload");
  });

  it("writes a vessel typed as a figure in liters and leaves out whatever was not given", () => {
    const text = hydroPneumaticRow({ make: "Grundfos", arrangement: "", flow: "", head: "", motorKw: "", vessel: "100", header: "", controls: [], drive: "" }).description;
    expect(text).toContain("Pressure Vessel 100 Liters");
    expect(text).toContain("Header - Ball Valve – NRV, Control Panel: PLC based Controls, Overload");
    expect(text).not.toMatch(/Flow Rate|Contains|\d+ kW/);
    expect(text).not.toMatch(/,\s*,|:\s*,/);
  });
});

describe("the tank accessories line", () => {
  it("is the sample quotation's, with the number of back up heaters chosen", () => {
    expect(tankAccessoriesRow(5).description).toBe("Compulsory Accessories of Tank: Temperature & Pressure Gauge, ARV, Back Up Heater: 6 kW x 5 Units with Thermostat.");
    expect(tankAccessoriesRow(1).description).toContain("6 kW x 1 Unit with Thermostat.");
    expect(tankAccessoriesRow(6).description).toContain("6 kW x 6 Units");
  });
});

describe("the lines a new water heating quotation starts with", () => {
  it("are the control panel, the plumbing, the accessories and the installation charges, in the order of the sample quotation", () => {
    const rows = startingWaterHeatingRows();
    expect(rows.map((r) => waterHeatingRank(r))).toEqual([3, 6, 9, 10]);
    expect(rows[0].description).toBe(controlPanelRow().description);
    expect(rows[1].description).toBe(plumbingRow().description);
    expect(arrangeWaterHeatingRows(rows)).toEqual(rows);
  });

  it("are new each time, so that changing one never changes the next quotation's", () => {
    const a = startingWaterHeatingRows();
    a[0].description = "changed";
    expect(startingWaterHeatingRows()[0].description).toBe(controlPanelRow().description);
  });
});

describe("the heads and flows of the pump models", () => {
  it("are listed smallest first, each once", () => {
    const models = pumpModels(WATER_HEATING_DEFAULTS.PUMP_MODEL);
    expect(pumpHeads(models)).toEqual(["13.5", "13.6", "14.7", "14.8", "16.1", "20.6", "22.7", "27", "29.6", "32.6"]);
  });
});

describe("an insulation as the sample quotation says it", () => {
  it("writes LRB as rockwool, the thickness first, and a cladding with a small c", () => {
    expect(insulationText("LRB 50 mm")).toBe("50 mm Rockwool");
    expect(insulationText("LRB 100 mm")).toBe("100 mm Rockwool");
    expect(insulationText("Puff 50 mm")).toBe("50 mm Puff");
    expect(insulationText("Nitrile 19 mm")).toBe("19 mm Nitrile");
    expect(insulationText("Nitrile 25mm")).toBe("25 mm Nitrile");
    expect(insulationText("0.46 mm Aluminum Cladding")).toBe("0.46 mm Aluminum cladding");
    expect(insulationText("GI Cladding")).toBe("GI cladding");
    expect(insulationText("Glass wool, 40 mm thick")).toBe("Glass wool, 40 mm thick");
  });
});

describe("the order of the lines", () => {
  const product = (id: string, isSparePart = false): CatalogProduct =>
    ({ id, name: "Commercial Heat Pump 47 kW", modelCode: id.toUpperCase(), isSparePart, customerPrice: null }) as unknown as CatalogProduct;
  const machine = (id: string): QuoteRow => ({ description: "Supply of Hot Water Air source heat pump – Output: 47 kW", quantity: "1", unitPrice: "", productId: id });
  const all = (): QuoteRow[] => [
    installationRow(),
    heatPumpAccessoriesRow(),
    tankAccessoriesRow(5),
    hydroPneumaticRow({ make: "Grundfos", arrangement: "2 Working + 1 Standby", flow: "48000", head: "19", motorKw: "2.2", vessel: "", header: "", controls: [], drive: "VFD" }),
    plumbingRow(),
    returnLinePumpRow({ make: "Grundfos", flow: "3000", head: "15" }),
    primaryPumpRow({ make: "Grundfos", flow: "10000", head: "10" }),
    controlPanelRow(),
    waterHeatingTankRow({ moc: "MS", dishThickness: "6", shellThickness: "6", testPressure: "4 kg/cm2", capacity: "7000", insulation: [], cladding: "" }),
    machine("p1"),
  ];

  it("gives every kind of line its own place, from the heat pump to the installation charges", () => {
    const products = [product("p1")];
    expect(all().map((r) => waterHeatingRank(r, products))).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  });

  it("puts the lines of the sample quotation in its order, whatever order they were added in", () => {
    const products = [product("p1")];
    const arranged = arrangeWaterHeatingRows(all(), products);
    expect(arranged.map((r) => waterHeatingRank(r, products))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("keeps lines of the same kind in the order they were added: two heat pumps, then two tanks", () => {
    const products = [product("p1"), product("p2")];
    const tankA = waterHeatingTankRow({ moc: "MS", dishThickness: "", shellThickness: "", testPressure: "", capacity: "5000", insulation: [], cladding: "" });
    const tankB = waterHeatingTankRow({ moc: "SS 304", dishThickness: "", shellThickness: "", testPressure: "", capacity: "2000", insulation: [], cladding: "" });
    const rows = [tankA, machine("p2"), tankB, machine("p1")];
    const arranged = arrangeWaterHeatingRows(rows, products);
    expect(arranged.map((r) => r.productId ?? r.description.slice(0, 2))).toEqual(["p2", "p1", "MS", "SS"]);
  });

  it("keeps a line typed by hand with the line before it, and an untouched first line first", () => {
    const products = [product("p1")];
    const note: QuoteRow = { description: "Extra work agreed on site", quantity: "1", unitPrice: "5000" };
    const rows = [{ description: "", quantity: "1", unitPrice: "" }, installationRow(), plumbingRow(), note, machine("p1")];
    const arranged = arrangeWaterHeatingRows(rows, products);
    expect(arranged.map((r) => r.description.slice(0, 12))).toEqual(["", "Supply of Ho", "CPVC Plumbin", "Extra work a", "Charges for "]);
  });

  it("does not count a spare part as a heat pump, or a line of another kind as any of them", () => {
    expect(waterHeatingRank({ description: "Gasket set", productId: "s1" }, [product("s1", true)])).toBeNull();
    expect(waterHeatingRank({ description: "Pipe – CPVC, Ø 65 mm" })).toBeNull();
  });

  it("finds out whether the installation charges are already on the quotation", () => {
    expect(hasInstallationLine([plumbingRow()])).toBe(false);
    expect(hasInstallationLine([plumbingRow(), installationRow()])).toBe(true);
  });
});
