import { describe, expect, it } from "vitest";
import { buildSpecification, capacityHint, capacityText } from "./product-spec";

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
