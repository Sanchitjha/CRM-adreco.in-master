import { describe, expect, it } from "vitest";
import {
  addCatalogLine,
  applyPastedRows,
  catalogCapacities,
  catalogLineDescription,
  machineCapacity,
  machinesByCapacity,
  parseCapacity,
  parseCellNumber,
  parseMachineQuery,
  parsePastedRows,
  printedColumns,
  stripEchoedFigures,
  suggestQuotationTitle,
  type CatalogProduct,
  type QuoteRow,
} from "@/lib/quotation-lines";

const evi: CatalogProduct = {
  id: "p1",
  name: "EVI Heat Pump 30 kW",
  modelCode: "EVI-30",
  isSparePart: false,
  customerPrice: 325000,
};

const compressor: CatalogProduct = {
  id: "p2",
  name: "Scroll Compressor 30 kW",
  modelCode: "SP-COMP-30",
  isSparePart: true,
  customerPrice: 48000.5,
};

const blank: QuoteRow = { description: "", quantity: "1", unitPrice: "" };

describe("catalogLineDescription", () => {
  it("shows the name with the model code", () => {
    expect(catalogLineDescription(evi)).toBe("EVI Heat Pump 30 kW (EVI-30)");
  });

  it("shows the line the product makes on a quotation when it has one", () => {
    const line = "Supply of Hot Water Air source heat pump – Output: 30 kW, Input: 7.1 kW";
    expect(catalogLineDescription({ ...evi, line })).toBe(line);
    expect(catalogLineDescription({ ...evi, line: `  ${line}\n` })).toBe(line);
  });

  it("falls back to the name and model code when the line is empty", () => {
    expect(catalogLineDescription({ ...evi, line: "" })).toBe("EVI Heat Pump 30 kW (EVI-30)");
    expect(catalogLineDescription({ ...evi, line: "  " })).toBe("EVI Heat Pump 30 kW (EVI-30)");
  });
});

describe("addCatalogLine", () => {
  it("fills the untouched starting row with the product and its customer price", () => {
    expect(addCatalogLine([blank], evi)).toEqual([
      { description: "EVI Heat Pump 30 kW (EVI-30)", quantity: "1", unitPrice: "325000", productId: "p1" },
    ]);
  });

  it("remembers the product the line was made from, so that its specification sheet can print", () => {
    expect(addCatalogLine([blank], evi)[0].productId).toBe("p1");
    expect(addCatalogLine([blank], compressor)[0].productId).toBe("p2");
  });

  it("writes the product's own line as the description", () => {
    const line = "Supply of Hot Water Air source heat pump – Output: 30 kW";
    const rows = addCatalogLine([blank], { ...evi, line });
    expect(rows[0].description).toBe(line);
    expect(rows[0].productId).toBe("p1");
  });

  it("adds one more unit to the line of the same product even when the text was edited", () => {
    const first = addCatalogLine([blank], evi).map((r) => ({ ...r, description: "EVI heat pump, rooftop, with extras" }));
    const rows = addCatalogLine(first, evi);
    expect(rows).toHaveLength(1);
    expect(rows[0].quantity).toBe("2");
  });

  it("keeps two machines with the same wording on two lines", () => {
    const line = "Supply of Hot Water Air source heat pump – Output: 37 kW, Input: 8.9 kW";
    const commercial: CatalogProduct = { ...evi, id: "c37", name: "Commercial 37 kW", modelCode: "C-37", line };
    const evi37: CatalogProduct = { ...evi, id: "e37", name: "EVI 37 kW", modelCode: "E-37", line };
    const rows = addCatalogLine(addCatalogLine([blank], commercial), evi37);
    expect(rows.map((r) => r.productId)).toEqual(["c37", "e37"]);
  });

  it("recognises a line typed by hand, which has no product, by its text", () => {
    const typed: QuoteRow = { description: "EVI Heat Pump 30 kW (EVI-30)", quantity: "1", unitPrice: "1" };
    const rows = addCatalogLine([typed], evi);
    expect(rows).toHaveLength(1);
    expect(rows[0].quantity).toBe("2");
  });

  it("keeps decimals in the price", () => {
    expect(addCatalogLine([blank], compressor)[0].unitPrice).toBe("48000.5");
  });

  it("appends below rows that already have content", () => {
    const typed: QuoteRow = { description: "Site survey", quantity: "1", unitPrice: "5000" };
    const rows = addCatalogLine([typed], evi);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual(typed);
    expect(rows[1].description).toBe("EVI Heat Pump 30 kW (EVI-30)");
  });

  it("does not take over a last row where something has been typed, even without a price", () => {
    const halfTyped: QuoteRow = { description: "Chimney work", quantity: "1", unitPrice: "" };
    expect(addCatalogLine([halfTyped], evi)).toHaveLength(2);
  });

  it("does not take over a last row where only a price has been typed", () => {
    const priceOnly: QuoteRow = { description: "", quantity: "1", unitPrice: "1200" };
    expect(addCatalogLine([priceOnly], evi)).toHaveLength(2);
  });

  it("replaces only the last row when it is untouched", () => {
    const typed: QuoteRow = { description: "Site survey", quantity: "1", unitPrice: "5000" };
    const rows = addCatalogLine([typed, blank], evi);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual(typed);
    expect(rows[1].description).toBe("EVI Heat Pump 30 kW (EVI-30)");
  });

  it("adds one more unit when the product is already on the quote, keeping its edited price", () => {
    const first = addCatalogLine([blank], evi);
    const edited = first.map((r) => ({ ...r, unitPrice: "310000" }));
    const rows = addCatalogLine(edited, evi);
    expect(rows).toHaveLength(1);
    expect(rows[0].quantity).toBe("2");
    expect(rows[0].unitPrice).toBe("310000");
  });

  it("counts from one when the existing quantity was cleared", () => {
    const rows = addCatalogLine([{ description: "EVI Heat Pump 30 kW (EVI-30)", quantity: "", unitPrice: "1" }], evi);
    expect(rows[0].quantity).toBe("1");
  });

  it("leaves the price blank when the catalog has none", () => {
    const rows = addCatalogLine([blank], { ...evi, customerPrice: null });
    expect(rows[0].unitPrice).toBe("");
  });

  it("does not change the rows it was given", () => {
    const original = [{ ...blank }];
    addCatalogLine(original, evi);
    expect(original).toEqual([blank]);
  });

  it("puts the product's specification under the description of the new line", () => {
    const withSpec: CatalogProduct = { ...evi, specification: "Heating capacity: 30 kW\nCOP: 4.3" };
    expect(addCatalogLine([blank], withSpec)[0].specification).toBe("Heating capacity: 30 kW\nCOP: 4.3");
  });

  it("leaves the specification off for a product that has none", () => {
    expect(addCatalogLine([blank], evi)[0]).not.toHaveProperty("specification");
    expect(addCatalogLine([blank], { ...evi, specification: "" })[0]).not.toHaveProperty("specification");
  });

  it("keeps an edited specification when the same product is added again", () => {
    const withSpec: CatalogProduct = { ...evi, specification: "COP: 4.3" };
    const first = addCatalogLine([blank], withSpec).map((r) => ({ ...r, specification: "COP: 4.5 at this site" }));
    const rows = addCatalogLine(first, withSpec);
    expect(rows).toHaveLength(1);
    expect(rows[0].quantity).toBe("2");
    expect(rows[0].specification).toBe("COP: 4.5 at this site");
  });

  it("does not take over a last row where only a specification has been typed", () => {
    const specOnly: QuoteRow = { description: "", quantity: "1", unitPrice: "", specification: "Voltage: 415 V" };
    expect(addCatalogLine([specOnly], evi)).toHaveLength(2);
  });
});

describe("parseCellNumber", () => {
  it("reads the ways a figure is written in a cell", () => {
    expect(parseCellNumber("7000")).toBe(7000);
    expect(parseCellNumber("7,000")).toBe(7000);
    expect(parseCellNumber("1,00,000")).toBe(100000);
    expect(parseCellNumber("₹ 7,000.50")).toBe(7000.5);
    expect(parseCellNumber("Rs. 500")).toBe(500);
  });

  it("returns null for anything that is not a plain number", () => {
    for (const cell of ["", "SET", "6kW", "1 Unit", "7000/-", "12-03", "-5"]) expect(parseCellNumber(cell)).toBeNull();
  });
});

describe("stripEchoedFigures", () => {
  const line = "Compulsory Accessories for Tank: Temperature & Pressure Gauge, ARV, Sensor Insert, Back Up Heater: 6kW or 3kW x 1 Unit with Thermostat";

  it("takes off the unit, quantity, rate and amount copied in from a table row", () => {
    expect(stripEchoedFigures(`${line} SET 1 7000 7000`, 1, 7000)).toBe(line);
    expect(stripEchoedFigures(`${line} NOS 2 5,000 10,000`, 2, 5000)).toBe(line);
    expect(stripEchoedFigures(`${line} 1 7000 7000`, 1, 7000)).toBe(line);
  });

  it("takes off a copied rate and amount on their own", () => {
    expect(stripEchoedFigures(`${line} 7000 7000`, 1, 7000)).toBe(line);
    expect(stripEchoedFigures(`${line} 5000 10000`, 2, 5000)).toBe(line);
  });

  it("leaves a description alone unless the figures are exactly this line's own", () => {
    expect(stripEchoedFigures(`${line} SET 1 7000 7000`, 1, 8000)).toBe(`${line} SET 1 7000 7000`);
    expect(stripEchoedFigures("EVI Heat Pump 30 kW 1 7000 7000", 2, 7000)).toBe("EVI Heat Pump 30 kW 1 7000 7000");
    expect(stripEchoedFigures("Heat pump 30 kW", 1, 30)).toBe("Heat pump 30 kW");
    expect(stripEchoedFigures("Back-up heater model ARC 7000", 1, 7000)).toBe("Back-up heater model ARC 7000");
  });

  it("never empties a description and keeps its line breaks", () => {
    expect(stripEchoedFigures("1 7000 7000", 1, 7000)).toBe("1 7000 7000");
    expect(stripEchoedFigures("Tank\n500 litres SET 1 60000 60000", 1, 60000)).toBe("Tank\n500 litres");
  });
});

describe("parsePastedRows", () => {
  it("leaves an ordinary paste alone", () => {
    expect(parsePastedRows("EVI Heat Pump 30 kW")).toBeNull();
    expect(parsePastedRows("line one\nline two")).toBeNull();
  });

  it("splits a table row into description, quantity and rate, dropping the unit and the amount", () => {
    expect(parsePastedRows("Compulsory Accessories for Tank\tSET\t1\t7000\t7000")).toEqual([
      { description: "Compulsory Accessories for Tank", quantity: "1", unitPrice: "7000" },
    ]);
    expect(parsePastedRows("Tank 500 L\t2\t60,000\t1,20,000")).toEqual([
      { description: "Tank 500 L", quantity: "2", unitPrice: "60000" },
    ]);
  });

  it("drops a serial number in front and reads several rows", () => {
    const rows = parsePastedRows("1\tHeat pump\tNos\t1\t325000\t325000\r\n2\tPlumbing material\t\t1\t8000\t8000\r\n");
    expect(rows).toEqual([
      { description: "Heat pump", quantity: "1", unitPrice: "325000" },
      { description: "Plumbing material", quantity: "1", unitPrice: "8000" },
    ]);
  });

  it("copes with fewer figures", () => {
    expect(parsePastedRows("Stand\t4\t500")).toEqual([{ description: "Stand", quantity: "4", unitPrice: "500" }]);
    expect(parsePastedRows("Stand\t1000\t1000")).toEqual([{ description: "Stand", quantity: "1", unitPrice: "1000" }]);
    expect(parsePastedRows("Stand\t1000")).toEqual([{ description: "Stand", quantity: "1", unitPrice: "1000" }]);
    expect(parsePastedRows("Stand\t")).toEqual([{ description: "Stand", quantity: "1", unitPrice: "" }]);
  });

  it("ignores lines with no words in them", () => {
    expect(parsePastedRows("1\t2\t3\n")).toBeNull();
  });
});

describe("applyPastedRows", () => {
  const rows: QuoteRow[] = [
    { description: "", quantity: "1", unitPrice: "" },
    { description: "Later row", quantity: "3", unitPrice: "50" },
  ];

  it("fills the row that was pasted into and adds the others after it", () => {
    const pasted: QuoteRow[] = [
      { description: "A", quantity: "2", unitPrice: "100" },
      { description: "B", quantity: "1", unitPrice: "200" },
    ];
    expect(applyPastedRows(rows, 0, pasted)).toEqual([
      { description: "A", quantity: "2", unitPrice: "100" },
      { description: "B", quantity: "1", unitPrice: "200" },
      { description: "Later row", quantity: "3", unitPrice: "50" },
    ]);
  });

  it("keeps the row's own quantity and price when the paste had none", () => {
    const typed: QuoteRow[] = [{ description: "x", quantity: "4", unitPrice: "900" }];
    expect(applyPastedRows(typed, 0, [{ description: "Only words", quantity: "1", unitPrice: "" }])).toEqual([
      { description: "Only words", quantity: "4", unitPrice: "900" },
    ]);
  });

  it("does not change the rows it was given", () => {
    const copy = JSON.parse(JSON.stringify(rows));
    applyPastedRows(rows, 1, [{ description: "Z", quantity: "1", unitPrice: "1" }]);
    expect(rows).toEqual(copy);
  });
});

describe("adding a heat pump by its capacity", () => {
  const machine = (id: string, name: string, kw: number | null, spare = false): CatalogProduct => ({
    id,
    name,
    modelCode: id.toUpperCase(),
    isSparePart: spare,
    customerPrice: 1000,
    heatingCapacityKw: kw,
  });
  const catalog = [
    machine("c33", "Commercial Heat Pump 33 kW", 33),
    machine("p33", "Pool Heat Pump 33 kW", 33),
    machine("c37", "Commercial Heat Pump 37 kW", 37),
    machine("d7", "Domestic Heat Pump 7.5 kW", 7.5),
    machine("thermostat", "Thermostat", null, true),
    machine("fan33", "Fan motor", 33, true),
    machine("none", "Machine with no capacity", null),
  ];

  it("reads the capacity as it is typed", () => {
    expect(parseCapacity("37")).toBe(37);
    expect(parseCapacity(" 37 kW ")).toBe(37);
    expect(parseCapacity("37kw")).toBe(37);
    expect(parseCapacity("7,5")).toBe(7.5);
    expect(parseCapacity("7.5 KW")).toBe(7.5);
  });

  it("does not take words or a sum for a capacity", () => {
    for (const text of ["", "  ", "abc", "0", "-5", "37 kW heat pump", "3 7", "37 kilowatt", "kW"]) expect(parseCapacity(text), text).toBeNull();
  });

  it("finds the machines with that capacity, and only machines", () => {
    expect(machinesByCapacity(catalog, 37).map((p) => p.id)).toEqual(["c37"]);
    expect(machinesByCapacity(catalog, 33).map((p) => p.id)).toEqual(["c33", "p33"]);
    expect(machinesByCapacity(catalog, 7.5).map((p) => p.id)).toEqual(["d7"]);
    expect(machinesByCapacity(catalog, 40)).toEqual([]);
  });

  it("lists the capacities the catalog has, smallest first and each once", () => {
    expect(catalogCapacities(catalog)).toEqual([7.5, 33, 37]);
    expect(catalogCapacities([])).toEqual([]);
  });

  describe("the capacity box with a word next to the capacity", () => {
    it("reads a capacity alone as before, with no words", () => {
      expect(parseMachineQuery("37")).toEqual({ kw: 37, words: [] });
      expect(parseMachineQuery(" 37 kW ")).toEqual({ kw: 37, words: [] });
      expect(parseMachineQuery("37kw")).toEqual({ kw: 37, words: [] });
      expect(parseMachineQuery("7,5")).toEqual({ kw: 7.5, words: [] });
      expect(parseMachineQuery("7.5 KW")).toEqual({ kw: 7.5, words: [] });
    });

    it("reads the words that say which machine of that capacity, wherever they stand", () => {
      expect(parseMachineQuery("37 EVI")).toEqual({ kw: 37, words: ["evi"] });
      expect(parseMachineQuery("37 kW EVI")).toEqual({ kw: 37, words: ["evi"] });
      expect(parseMachineQuery("37kw evi")).toEqual({ kw: 37, words: ["evi"] });
      expect(parseMachineQuery("EVI 37")).toEqual({ kw: 37, words: ["evi"] });
      expect(parseMachineQuery("evi 37 kW")).toEqual({ kw: 37, words: ["evi"] });
      expect(parseMachineQuery("37 kW commercial heat pump")).toEqual({ kw: 37, words: ["commercial", "heat", "pump"] });
    });

    it("has no capacity in words alone, in a sign, or in zero", () => {
      for (const text of ["", "  ", "abc", "evi", "0", "-5", "kW", "evi kW"]) expect(parseMachineQuery(text), text).toBeNull();
    });

    it("finds the machine of that capacity that mentions the word, in its name, code, series or category", () => {
      const sized = (id: string, name: string, extra: Partial<CatalogProduct> = {}): CatalogProduct => ({
        id,
        name,
        modelCode: id.toUpperCase(),
        isSparePart: false,
        customerPrice: 1000,
        heatingCapacityKw: 37,
        ...extra,
      });
      const both = [
        sized("c37", "Commercial Heat Pump 37 kW", { series: "Commercial" }),
        sized("e37", "Heat Pump 37 kW", { series: "EVI", category: "Low temperature" }),
        sized("d37", "Heat Pump 37 kW (Domestic)", { modelCode: "ARC-D-37" }),
      ];
      expect(machinesByCapacity(both, 37).map((p) => p.id)).toEqual(["c37", "e37", "d37"]);
      expect(machinesByCapacity(both, 37, ["evi"]).map((p) => p.id)).toEqual(["e37"]);
      expect(machinesByCapacity(both, 37, ["commercial"]).map((p) => p.id)).toEqual(["c37"]);
      expect(machinesByCapacity(both, 37, ["domestic"]).map((p) => p.id)).toEqual(["d37"]);
      expect(machinesByCapacity(both, 37, ["low", "temperature"]).map((p) => p.id)).toEqual(["e37"]);
      expect(machinesByCapacity(both, 37, ["evi", "commercial"])).toEqual([]);
      expect(machinesByCapacity(both, 37, ["pool"])).toEqual([]);
      expect(machinesByCapacity(both, 40, ["evi"])).toEqual([]);
    });
  });

  describe("a machine whose capacity was never filled in", () => {
    const unfilled = [
      machine("a40", "Commercial Heat Pump 40 kW", null),
      { ...machine("code52", "Pool Heat Pump", null), modelCode: "CHP-52KW" },
      machine("comma", "Domestic Heat Pump 7,5 kW", null),
      machine("storage", "Buffer tank 3 kWh storage", null),
      machine("plain", "Heat pump", null),
      machine("spare", "Compressor 40 kW", null, true),
      machine("both", "Heat Pump 30 kW", 33),
    ];

    it("takes the capacity its name or model code states", () => {
      expect(machineCapacity(unfilled[0])).toBe(40);
      expect(machineCapacity(unfilled[1])).toBe(52);
      expect(machineCapacity(unfilled[2])).toBe(7.5);
    });

    it("does not mistake kWh, or a name with no figure, for a capacity", () => {
      expect(machineCapacity(unfilled[3])).toBeNull();
      expect(machineCapacity(unfilled[4])).toBeNull();
    });

    it("goes by the figure kept on the product when there is one", () => {
      expect(machineCapacity(unfilled[6])).toBe(33);
    });

    it("lets typing the capacity find such a machine, and lists its capacity with the others", () => {
      expect(machinesByCapacity(unfilled, 40).map((p) => p.id)).toEqual(["a40"]);
      expect(machinesByCapacity(unfilled, 52).map((p) => p.id)).toEqual(["code52"]);
      // The capacity suggestions are the figures kept on the products, or the ones the names state when none was kept.
      expect(catalogCapacities(unfilled)).toEqual([7.5, 33, 40, 52]);
    });

    it("finds a machine by the size its name states as well as by its exact capacity", () => {
      // "Heat Pump 30 kW" has 33 kW kept on it: both are what somebody may type.
      expect(machinesByCapacity(unfilled, 30).map((p) => p.id)).toEqual(["both"]);
      expect(machinesByCapacity(unfilled, 33).map((p) => p.id)).toEqual(["both"]);
      expect(machinesByCapacity(unfilled, 31)).toEqual([]);
    });

    it("finds a machine called 23 kW whose sheet says 23.3 kW by typing either", () => {
      const sheet = [machine("c23", "Commercial Heat Pump 23 kW", 23.3), machine("c37", "Commercial Heat Pump 37 kW", 37)];
      expect(machinesByCapacity(sheet, 23).map((p) => p.id)).toEqual(["c23"]);
      expect(machinesByCapacity(sheet, 23.3).map((p) => p.id)).toEqual(["c23"]);
      expect(machinesByCapacity(sheet, 37).map((p) => p.id)).toEqual(["c37"]);
      expect(machinesByCapacity(sheet, 24)).toEqual([]);
    });
  });
});

describe("suggestQuotationTitle", () => {
  const heatPump = (id: string, name: string, kw: number | null, extra: Partial<CatalogProduct> = {}): CatalogProduct => ({
    id,
    name,
    modelCode: id.toUpperCase(),
    isSparePart: false,
    customerPrice: null,
    heatingCapacityKw: kw,
    category: "Commercial Heat Pump",
    ...extra,
  });
  const line = (productId?: string): QuoteRow => ({ description: "A line", quantity: "1", unitPrice: "1000", ...(productId ? { productId } : {}) });
  const catalog = [
    heatPump("c47", "Commercial Heat Pump 47 kW", 47),
    heatPump("c37", "Commercial Heat Pump 37 kW", 37),
    heatPump("c23", "Commercial Heat Pump 23 kW", 23.3),
    heatPump("d7", "Domestic Heat Pump 7 kW", 7, { category: "Domestic Heat Pump" }),
    heatPump("hc88", "Heating and Cooling Heat Pump 88 kW", 88, { category: "Heat Pump Central Heating System" }),
    heatPump("pool21", "Pool Heat Pump 21 kW", 21, { category: "Swimming Pool Heat Pump" }),
    heatPump("tank", "Storage tank 1000 L", null),
    heatPump("spare", "Compressor 40 kW", 40, { isSparePart: true }),
  ];

  it("is the company's title line for the heat pumps on the quotation, in the order of the lines", () => {
    expect(suggestQuotationTitle([line("c47"), line("c37")], catalog)).toBe("Commercial Offer – 47 kW & 37 kW Heat Pump – (Water Heating System)");
    expect(suggestQuotationTitle([line("c37")], catalog)).toBe("Commercial Offer – 37 kW Heat Pump – (Water Heating System)");
  });

  it("lists three or more with commas and an ampersand, each size once", () => {
    expect(suggestQuotationTitle([line("c47"), line("c37"), line("c23")], catalog)).toBe(
      "Commercial Offer – 47 kW, 37 kW & 23 kW Heat Pump – (Water Heating System)",
    );
    // The same machine on two lines, or two machines of one size, give the size once.
    expect(suggestQuotationTitle([line("c47"), line("c37"), line("c47")], catalog)).toBe("Commercial Offer – 47 kW & 37 kW Heat Pump – (Water Heating System)");
  });

  it("calls a machine by the size in its name (23 kW), not by the 23.3 kW on its sheet", () => {
    expect(suggestQuotationTitle([line("c23")], catalog)).toContain("23 kW Heat Pump");
    expect(suggestQuotationTitle([line("c23")], catalog)).not.toContain("23.3");
  });

  it("says Offer, not Commercial Offer, when a machine on it is not a commercial one", () => {
    expect(suggestQuotationTitle([line("c37"), line("d7")], catalog)).toBe("Offer – 37 kW & 7 kW Heat Pump – (Water Heating System)");
  });

  it("says Heating and Cooling when every machine heats and cools", () => {
    expect(suggestQuotationTitle([line("hc88")], catalog)).toBe("Offer – 88 kW Heat Pump – (Heating and Cooling System)");
    expect(suggestQuotationTitle([line("hc88"), line("c37")], catalog)).toContain("(Water Heating System)");
  });

  it("leaves out spare parts, pool heat pumps, other lines and lines typed by hand", () => {
    expect(suggestQuotationTitle([line("tank"), line("spare"), line("pool21"), line(), line("c47")], catalog)).toBe(
      "Commercial Offer – 47 kW Heat Pump – (Water Heating System)",
    );
  });

  it("has nothing to suggest when no heat pump from the catalog is on the quotation", () => {
    expect(suggestQuotationTitle([], catalog)).toBeNull();
    expect(suggestQuotationTitle([line(), line("tank"), line("spare"), line("pool21")], catalog)).toBeNull();
    expect(suggestQuotationTitle([line("gone")], catalog)).toBeNull();
  });
});

describe("printedColumns", () => {
  it("keeps every column when prices print", () => {
    expect(printedColumns([{ quantity: 1 }, { quantity: 3 }], true)).toEqual({ quantity: true, prices: true });
    expect(printedColumns([{ quantity: 1 }], true)).toEqual({ quantity: true, prices: true });
  });

  it("lists the items only when prices do not print, and keeps the quantity only when a line is not for exactly one", () => {
    expect(printedColumns([{ quantity: 1 }, { quantity: 1 }], false)).toEqual({ quantity: false, prices: false });
    expect(printedColumns([{ quantity: 1 }, { quantity: 2 }], false)).toEqual({ quantity: true, prices: false });
    expect(printedColumns([], false)).toEqual({ quantity: false, prices: false });
  });
});
