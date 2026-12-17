import { describe, expect, it } from "vitest";
import { buildSpecification, specificationRows } from "@/lib/product-spec";

describe("specificationRows", () => {
  it("makes one row of each line, tidying spaces and dropping blank lines", () => {
    expect(specificationRows("  Heating capacity:   71 kW \r\n\r\n COP: 3.9\n   \nNet weight: 590 kg ")).toEqual([
      "Heating capacity: 71 kW",
      "COP: 3.9",
      "Net weight: 590 kg",
    ]);
  });

  it("gives nothing for nothing", () => {
    expect(specificationRows(null)).toEqual([]);
    expect(specificationRows(undefined)).toEqual([]);
    expect(specificationRows(" \n \n")).toEqual([]);
  });
});

describe("buildSpecification, with the machine's own full specification", () => {
  it("uses all of its rows as they are, then the warranty", () => {
    expect(
      buildSpecification({
        specification: "Heating capacity: 71 kW\nFan quantity: 2\nNet weight: 590 kg",
        warrantyMonths: 24,
        // The details below would make other lines; the full specification replaces them, so nothing is said twice.
        heatingCapacityKw: 70,
        refrigerant: "R32",
      }),
    ).toBe("Heating capacity: 71 kW\nFan quantity: 2\nNet weight: 590 kg\nWarranty: 24 months");
  });

  it("leaves the warranty row out when asked to: the specification under a heat pump on a quotation has none", () => {
    expect(buildSpecification({ specification: "Heating capacity: 71 kW\nNet weight: 590 kg", warrantyMonths: 24 }, { warranty: false })).toBe(
      "Heating capacity: 71 kW\nNet weight: 590 kg",
    );
    expect(buildSpecification({ heatingCapacityKw: 12, warrantyMonths: 24 }, { warranty: false })).toBe("Heating capacity: 12 kW");
    // A warranty row the product itself has is its own and stays.
    expect(buildSpecification({ specification: "COP: 3.9\nWarranty: 5 years on the compressor", warrantyMonths: 24 }, { warranty: false })).toBe(
      "COP: 3.9\nWarranty: 5 years on the compressor",
    );
  });

  it("does not add the warranty a second time when the rows already have it", () => {
    expect(buildSpecification({ specification: "COP: 3.9\nWarranty: 5 years on the compressor", warrantyMonths: 24 })).toBe(
      "COP: 3.9\nWarranty: 5 years on the compressor",
    );
  });

  it("has no warranty line when the product has no warranty period", () => {
    expect(buildSpecification({ specification: "COP: 3.9", warrantyMonths: 0 })).toBe("COP: 3.9");
    expect(buildSpecification({ specification: "COP: 3.9" })).toBe("COP: 3.9");
  });

  it("falls back to the details when the specification is empty or only blanks", () => {
    expect(buildSpecification({ specification: " \n ", heatingCapacityKw: 12, warrantyMonths: 24 })).toBe(
      "Heating capacity: 12 kW\nWarranty: 24 months",
    );
    expect(buildSpecification({ specification: null, heatingCapacityKw: 12 })).toBe("Heating capacity: 12 kW");
    expect(buildSpecification({ specification: "", warrantyMonths: 24 })).toBe("");
  });
});
