import { describe, expect, it } from "vitest";
import {
  buildSpecification,
  capacityHint,
  capacityText,
  isHeatingCoolingHeatPump,
  machineLineText,
  standardMachineLine,
} from "./product-spec";

describe("the wording of a heat pump that heats and cools", () => {
  // From the company's space heating quotation: "Supply of Air source heat pump, Heating and Cooling system with ...".
  const head = "Supply of Air source heat pump, Heating and Cooling system with microprocessor controller along with necessary accessories";
  const figures = { heatingCapacityKw: 88, inputPowerKw: 20.95, operatingRange: "-7°C to 43°C" };
  const line = `${head} – Output: 88 kW, Input: 20.95 kW, working Temperature -7°C to 43°C`;

  it("is used when the name or the category says heating and cooling, reversible, central heating or space heating", () => {
    expect(standardMachineLine({ ...figures, name: "Heating and Cooling Heat Pump 88 kW" })).toBe(line);
    expect(standardMachineLine({ ...figures, name: "Heating & Cooling Heat Pump 88 kW" })).toBe(line);
    expect(standardMachineLine({ ...figures, category: "Heating/Cooling" })).toBe(line);
    expect(standardMachineLine({ ...figures, name: "Reversible heat pump 88 kW" })).toBe(line);
    expect(standardMachineLine({ ...figures, category: "Heat Pump Central Heating System" })).toBe(line);
    expect(standardMachineLine({ ...figures, category: "Space heating" })).toBe(line);
    expect(machineLineText({ ...figures, category: "Heat Pump Central Heating System" })).toBe(line);
  });

  it("is not used for a hot water machine, a pool heat pump or one that only heats", () => {
    for (const product of [
      { name: "Commercial Heat Pump 88 kW", category: "Commercial Heat Pump" },
      { name: "Domestic Heat Pump 7 kW", category: "Domestic Heat Pump" },
      { name: "EVI Heat Pump 37 kW", category: "EVI Heat Pump" },
      { name: "Heating element 3 kW" },
      {},
    ]) {
      expect(standardMachineLine({ ...figures, ...product })).toContain("Supply of Hot Water Air source heat pump, Hot water system");
      expect(isHeatingCoolingHeatPump(product)).toBe(false);
    }
  });

  it("keeps a swimming pool heat pump out of both wordings, and the product's own line over either", () => {
    expect(machineLineText({ ...figures, name: "Reversible pool heat pump 88 kW" })).toBeNull();
    expect(machineLineText({ ...figures, category: "Central heating", quotationLine: "Supply of our own wording" })).toBe("Supply of our own wording");
  });
});

describe("standardMachineLine", () => {
  const head = "Supply of Hot Water Air source heat pump, Hot water system with microprocessor controller along with necessary accessories";

  it("says the output, the input and the working temperature, as in the client's own proposals", () => {
    // The 47 kW sheet: heating capacity 47, power input 11, outdoor temperature -7 to +43.
    expect(standardMachineLine({ heatingCapacityKw: 47, inputPowerKw: 11, operatingRange: "-7°C to 43°C" })).toBe(
      `${head} – Output: 47 kW, Input: 11 kW, working Temperature -7°C to 43°C`,
    );
    // The 37 kW sheet and the 172 kW sheet, with figures that are not whole numbers.
    expect(standardMachineLine({ heatingCapacityKw: 37, inputPowerKw: 8.9, operatingRange: "-7°C to 43°C" })).toContain(
      "Output: 37 kW, Input: 8.9 kW, working",
    );
    expect(standardMachineLine({ heatingCapacityKw: 172, inputPowerKw: 40.95, operatingRange: "-7°C to 43°C" })).toContain(
      "Output: 172 kW, Input: 40.95 kW, working",
    );
  });

  it("reads figures as the database hands them over", () => {
    const decimal = (text: string) => ({ toString: () => text });
    expect(standardMachineLine({ heatingCapacityKw: decimal("23.30"), inputPowerKw: decimal("5.50") })).toBe(
      `${head} – Output: 23.3 kW, Input: 5.5 kW`,
    );
  });

  it("leaves out the input and the temperature when the product does not have them", () => {
    expect(standardMachineLine({ heatingCapacityKw: 18 })).toBe(`${head} – Output: 18 kW`);
    expect(standardMachineLine({ heatingCapacityKw: 18, operatingRange: "  " })).toBe(`${head} – Output: 18 kW`);
    expect(standardMachineLine({ heatingCapacityKw: 18, operatingRange: "-7°C to 43°C" })).toBe(
      `${head} – Output: 18 kW, working Temperature -7°C to 43°C`,
    );
  });

  it("has nothing to say about a product with no capacity", () => {
    expect(standardMachineLine({})).toBeNull();
    expect(standardMachineLine({ heatingCapacityKw: 0, inputPowerKw: 5 })).toBeNull();
  });
});

describe("machineLineText", () => {
  it("is the product's own wording when it has some, kept with its line breaks", () => {
    expect(machineLineText({ heatingCapacityKw: 37, quotationLine: "  EVI heat pump for -25°C\r\nOutput: 37 kW  " })).toBe(
      "EVI heat pump for -25°C\nOutput: 37 kW",
    );
  });

  it("is the standard wording when the product has none of its own", () => {
    for (const quotationLine of [undefined, null, "", "   \n "]) {
      expect(machineLineText({ heatingCapacityKw: 37, inputPowerKw: 8.9, quotationLine })).toContain("Output: 37 kW, Input: 8.9 kW");
    }
  });

  it("is nothing for a product with neither wording nor capacity", () => {
    expect(machineLineText({ quotationLine: null })).toBeNull();
  });

  it("gives a swimming pool heat pump no hot water wording either, unless one was written for it", () => {
    const pool = { name: "Pool Heat Pump 21 kW", category: "Swimming Pool Heat Pump", heatingCapacityKw: 21, inputPowerKw: 4.5, operatingRange: "-5°C to 43°C" };
    expect(machineLineText(pool)).toBeNull();
    expect(machineLineText({ ...pool, quotationLine: "Supply of Swimming Pool Heat Pump – Output: 21 kW" })).toBe("Supply of Swimming Pool Heat Pump – Output: 21 kW");
    // The category alone, or the name alone, is enough to tell it.
    expect(machineLineText({ category: "Pool heat pump", heatingCapacityKw: 21 })).toBeNull();
    expect(machineLineText({ name: "Heat pump for pool 21 kW", heatingCapacityKw: 21 })).toBeNull();
    // A word that merely contains "pool" is not a pool heat pump.
    expect(machineLineText({ name: "Cesspool Heat Pump 21 kW", heatingCapacityKw: 21 })).not.toBeNull();
    expect(machineLineText({ name: "Commercial Heat Pump 21 kW", category: "Commercial Heat Pump", heatingCapacityKw: 21 })).not.toBeNull();
  });

  it("gives a spare part only the line written for it, never the heat pump wording", () => {
    expect(machineLineText({ isSparePart: true, heatingCapacityKw: 30, inputPowerKw: 7 })).toBeNull();
    expect(machineLineText({ isSparePart: true, heatingCapacityKw: 30, quotationLine: "Scroll compressor for the 30 kW heat pump" })).toBe(
      "Scroll compressor for the 30 kW heat pump",
    );
  });
});

describe("buildSpecification", () => {
  it("lists every detail the product has, one Label: value line each", () => {
    expect(
      buildSpecification({
        heatingCapacityKw: 30,
        inputPowerKw: 7.1,
        cop: 4.35,
        refrigerant: "R410A",
        compressor: "Scroll",
        heatExchanger: "Titanium shell & tube",
        operatingRange: "-25°C to 43°C ambient",
        warrantyMonths: 24,
      }),
    ).toBe(
      [
        "Heating capacity: 30 kW",
        "Power input: 7.1 kW",
        "COP: 4.35",
        "Refrigerant: R410A",
        "Compressor: Scroll",
        "Heat exchanger: Titanium shell & tube",
        "Operating range: -25°C to 43°C ambient",
        "Warranty: 24 months",
      ].join("\n"),
    );
  });

  it("leaves out what the product does not have", () => {
    expect(buildSpecification({ heatingCapacityKw: 12, refrigerant: "R32", warrantyMonths: 24 })).toBe(
      "Heating capacity: 12 kW\nRefrigerant: R32\nWarranty: 24 months",
    );
  });

  it("reads figures as the database hands them over, with their trailing zeros", () => {
    const decimal = (text: string) => ({ toString: () => text });
    expect(buildSpecification({ heatingCapacityKw: decimal("30.00"), inputPowerKw: decimal("7.10"), cop: decimal("4.30") })).toBe(
      "Heating capacity: 30 kW\nPower input: 7.1 kW\nCOP: 4.3",
    );
  });

  it("gives nothing when the only thing known is the warranty, which every product has", () => {
    expect(buildSpecification({ warrantyMonths: 12 })).toBe("");
    expect(buildSpecification({})).toBe("");
    expect(buildSpecification({ heatingCapacityKw: null, inputPowerKw: 0, cop: undefined, refrigerant: "  ", warrantyMonths: 12 })).toBe("");
  });

  it("tidies spaces and ignores blank text", () => {
    expect(buildSpecification({ heatingCapacityKw: 20, refrigerant: "  R410A  ", compressor: "", heatExchanger: null })).toBe(
      "Heating capacity: 20 kW\nRefrigerant: R410A",
    );
  });
});

describe("capacityText", () => {
  it("writes a capacity as kW", () => {
    expect(capacityText(30)).toBe("30 kW");
    expect(capacityText("7.50")).toBe("7.5 kW");
    expect(capacityText(null)).toBeNull();
    expect(capacityText(0)).toBeNull();
  });
});

describe("capacityHint", () => {
  it("adds the capacity when the name does not say it", () => {
    expect(capacityHint("Commercial Heat Pump", 33)).toBe("33 kW");
    expect(capacityHint("EVI Heat Pump 30 kW", 12)).toBe("12 kW");
  });

  it("stays quiet when the name already has it, however it is spaced", () => {
    expect(capacityHint("EVI Heat Pump 30 kW", 30)).toBeNull();
    expect(capacityHint("EVI Heat Pump 30kW", 30)).toBeNull();
    expect(capacityHint("Domestic Heat Pump 7.5 KW", 7.5)).toBeNull();
  });

  it("does not take part of another number for the capacity", () => {
    // 130 kW is not 30 kW, and 2.5 kW is not 5 kW.
    expect(capacityHint("Industrial Heat Pump 130 kW", 30)).toBe("30 kW");
    expect(capacityHint("Heat Pump 2.5 kW", 5)).toBe("5 kW");
  });

  it("gives nothing for a product with no capacity", () => {
    expect(capacityHint("Thermostat", null)).toBeNull();
  });
});
