import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { COMMERCIAL_MACHINES, DOMESTIC_MACHINES, EVI_10_MACHINES, EVI_MACHINES, builtinSpecificationText, type BuiltinMachine } from "@/lib/builtin-machines";
import { buildSpecification, machineLineText } from "@/lib/product-spec";
import { addCatalogLine, machinesByCapacity, parseMachineQuery, type CatalogProduct } from "@/lib/quotation-lines";

const schema = fs.readFileSync(path.join(process.cwd(), "prisma/schema.prisma"), "utf8");

const SIZES = [10.2, 18, 23, 37, 47, 71, 88, 102, 172];
const byKw = (kw: number): BuiltinMachine => {
  const machine = COMMERCIAL_MACHINES.find((m) => m.sizeKw === kw);
  if (!machine) throw new Error(`no ${kw} kW machine`);
  return machine;
};
const rowsOf = (m: BuiltinMachine) => [...m.specification];

/** The product record of a built-in machine as the quotation's catalog sees it. */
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
    specification: buildSpecification(source),
  };
}

describe("the company's built-in commercial heat pumps", () => {
  it("are the nine of the sheets: 10.2, 18, 23, 37, 47, 71, 88, 102 and 172 kW", () => {
    expect(COMMERCIAL_MACHINES.map((m) => m.sizeKw)).toEqual(SIZES);
    expect(new Set(COMMERCIAL_MACHINES.map((m) => m.id)).size).toBe(9);
    expect(new Set(COMMERCIAL_MACHINES.map((m) => m.modelCode.toLowerCase())).size).toBe(9);
    expect(new Set(COMMERCIAL_MACHINES.map((m) => m.name.toLowerCase())).size).toBe(9);
    expect(COMMERCIAL_MACHINES.every((m) => m.category === "Commercial Heat Pump")).toBe(true);
    expect(COMMERCIAL_MACHINES.map((m) => m.name)).toEqual(SIZES.map((kw) => `Commercial Heat Pump ${kw} kW`));
  });

  it("have the model code of their sheet where the sheet prints one, and the company's pattern where it does not", () => {
    expect(COMMERCIAL_MACHINES.map((m) => m.modelCode)).toEqual(SIZES.map((kw) => `ARC/PW/C/${kw}`));
    expect(COMMERCIAL_MACHINES.filter((m) => m.modelCodeOnSheet).map((m) => m.sizeKw)).toEqual([10.2, 18, 23]);
  });

  it("keep the figures of the sheets (the 23 kW machine is called 23 kW and states 23.3)", () => {
    expect(COMMERCIAL_MACHINES.map((m) => [m.heatingCapacityKw, m.inputPowerKw, m.cop])).toEqual([
      [10.2, 2.7, 3.9],
      [18, 4.5, 4],
      [23.3, 5.5, 4.24],
      [37, 8.9, 4.1],
      [47, 11, 4.2],
      [71, 18, 3.9],
      [88, 20.95, 4.2],
      [102, 23.7, 4.3],
      [172, 40.95, 4.2],
    ]);
  });

  it("carry every row of their sheet, not a handful of details", () => {
    const labels = [
      "Heating capacity", "Power input", "COP", "Power supply", "Compressor type/brand", "Compressor quantity", "Fan type",
      "Fan quantity", "Heat exchanger", "Refrigerant", "Refrigerant control", "Defrosting", "Nominal water flow", "Water connection",
      "Sound level", "Maximum water temperature", "Outdoor temperature operating limit", "Degree of protection", "Net weight",
      "Length", "Width", "Height",
    ];
    for (const m of COMMERCIAL_MACHINES) {
      const have = rowsOf(m).map((row) => row.slice(0, row.indexOf(":")));
      // The 102 kW sheet has a blank net weight, so it has no such row; every other sheet has all 22 of these.
      const expected = m.sizeKw === 102 ? labels.filter((l) => l !== "Net weight") : labels;
      for (const label of expected) expect(have, `${m.name} has "${label}"`).toContain(label);
    }
    expect(rowsOf(byKw(10.2))).toHaveLength(22);
    expect(rowsOf(byKw(37))).toHaveLength(22);
    expect(rowsOf(byKw(102))).toHaveLength(21);
  });

  it("have the rows that only some sheets have: the hot water output (23 kW) and the test condition (18 and 23 kW)", () => {
    const with_ = (label: string) => COMMERCIAL_MACHINES.filter((m) => rowsOf(m).some((r) => r.startsWith(`${label}:`))).map((m) => m.sizeKw);
    expect(with_("Hot water output")).toEqual([23]);
    expect(with_("Nominal test condition")).toEqual([18, 23]);
    expect(rowsOf(byKw(23))).toContain("Hot water output: 485 L/h");
  });

  it("have, for the 71 kW machine, what its sheet says (the input power is 18, not '1 8')", () => {
    expect(rowsOf(byKw(71))).toEqual([
      "Heating capacity: 71 kW",
      "Power input: 18 kW",
      "COP: 3.9",
      "Power supply: 380V 3N~/50Hz",
      "Compressor type/brand: Copeland",
      "Compressor quantity: 2",
      "Fan type: Axial",
      "Fan quantity: 2",
      "Heat exchanger: Shell in Tube",
      "Refrigerant: R410A",
      "Refrigerant control: Electronic expansion valve",
      "Defrosting: Four way valve reverse defrosting",
      "Nominal water flow: 12.2 m³/h",
      "Water connection: 50 mm",
      "Sound level: ≤ 67 dB(A)",
      "Maximum water temperature: 60°C",
      "Outdoor temperature operating limit: -7°C to 43°C",
      "Degree of protection: IPX4",
      "Net weight: 590 kg",
      "Length: 1705 mm",
      "Width: 1005 mm",
      "Height: 1250 mm",
    ]);
  });

  it("have, for the 102 kW machine, no net weight (its sheet leaves the cell blank) and the rest of its sheet", () => {
    const rows = rowsOf(byKw(102));
    expect(rows.some((r) => /net weight/i.test(r))).toBe(false);
    expect(rows).toContain("Nominal water flow: 15.5 m³/h");
    expect(rows).toContain("Water connection: 65 mm flange");
    expect(rows).toContain("Sound level: ≤ 73 dB(A)");
    expect(rows).toContain("Length: 2000 mm");
    expect(rows).toContain("Height: 1310 mm");
  });

  it("agree with their own rows (the figures kept on the product are the ones in the specification)", () => {
    for (const m of COMMERCIAL_MACHINES) {
      const rows = rowsOf(m);
      expect(rows, m.name).toContain(`Heating capacity: ${m.heatingCapacityKw} kW`);
      expect(rows, m.name).toContain(`Power input: ${m.inputPowerKw} kW`);
      expect(rows, m.name).toContain(`COP: ${m.cop}`);
      expect(rows, m.name).toContain(`Refrigerant: ${m.refrigerant}`);
      expect(rows, m.name).toContain(`Outdoor temperature operating limit: ${m.operatingRange}`);
      expect(rows.some((r) => r.startsWith(`Compressor type/brand: ${m.compressor}`)), m.name).toBe(true);
      expect(rows, m.name).toContain(`Heat exchanger: ${m.heatExchanger.replace(/^TUBE AND TUBE$/, "Tube and tube")}`);
    }
  });

  it("are all one 'Label: value' to a line, with nothing of the company's address, phone numbers or mail in them", () => {
    for (const m of COMMERCIAL_MACHINES) {
      for (const row of rowsOf(m)) {
        expect(row, `${m.name}: ${row}`).toMatch(/^[^:]+: \S.*$/);
        expect(row, `${m.name}: ${row}`).not.toMatch(/@|www\.|https?:|contact|plot #|\b\d{4}[- ]?\d{6,}\b/i);
      }
    }
  });
});

describe("a built-in machine on a quotation", () => {
  const catalog = COMMERCIAL_MACHINES.map(catalogProduct);

  it("brings all the rows of its sheet and its warranty under the line, not a few details", () => {
    for (const m of COMMERCIAL_MACHINES) {
      const lines = buildSpecification({
        specification: builtinSpecificationText(m),
        warrantyMonths: 24,
        heatingCapacityKw: m.heatingCapacityKw,
        inputPowerKw: m.inputPowerKw,
      }).split("\n");
      expect(lines.slice(0, -1), m.name).toEqual(rowsOf(m));
      expect(lines[lines.length - 1]).toBe("Warranty: 24 months");
    }
  });

  it("is found by typing its capacity, and only that machine comes", () => {
    for (const m of COMMERCIAL_MACHINES) {
      const query = parseMachineQuery(String(m.sizeKw));
      expect(query, String(m.sizeKw)).not.toBeNull();
      expect(machinesByCapacity(catalog, query!.kw, query!.words).map((p) => p.id), String(m.sizeKw)).toEqual([m.id]);
    }
    // The 23 kW machine states 23.3 kW on its sheet and is found by either figure.
    expect(machinesByCapacity(catalog, 23.3).map((p) => p.name)).toEqual(["Commercial Heat Pump 23 kW"]);
  });

  it("is added as a line with the standard wording and every row of its sheet to start with", () => {
    const rows = addCatalogLine([], catalog.find((p) => p.name.includes(" 71 kW"))!);
    expect(rows).toHaveLength(1);
    expect(rows[0].description).toBe(
      "Supply of Hot Water Air source heat pump, Hot water system with microprocessor controller along with necessary accessories – Output: 71 kW, Input: 18 kW, working Temperature -7°C to 43°C",
    );
    expect(rows[0].productId).toBe("builtin-commercial-71");
    expect(rows[0].specification?.split("\n")).toEqual([...rowsOf(byKw(71)), "Warranty: 24 months"]);
    expect(rows[0].unitPrice).toBe("");
  });
});

describe("the built-in domestic heat pumps (5, 7 and 10 kW) and the 10 kW EVI one", () => {
  it("are the three domestic machines of the sheets, called by their size, with the company's DOM-<kW> code", () => {
    expect(DOMESTIC_MACHINES.map((m) => m.name)).toEqual(["Domestic Heat Pump 5 kW", "Domestic Heat Pump 7 kW", "Domestic Heat Pump 10 kW"]);
    expect(DOMESTIC_MACHINES.map((m) => m.modelCode)).toEqual(["DOM-5", "DOM-7", "DOM-10"]);
    expect(DOMESTIC_MACHINES.every((m) => !m.modelCodeOnSheet && m.category === "Domestic Heat Pump")).toBe(true);
    expect(DOMESTIC_MACHINES.map((m) => [m.heatingCapacityKw, m.inputPowerKw, m.cop])).toEqual([
      [4.9, 1.34, 3.6],
      [6.8, 1.87, 3.6],
      [9.5, 2.61, 3.6],
    ]);
    expect(DOMESTIC_MACHINES.every((m) => m.operatingRange === "-7°C to 43°C")).toBe(true);
  });

  it("have the rows of their sheets, a blank cell (the 5 kW compressor quantity) having none", () => {
    for (const m of DOMESTIC_MACHINES) {
      expect(m.specification, m.name).toContain(`Heating capacity: ${m.heatingCapacityKw} kW`);
      expect(m.specification, m.name).toContain("Power supply: 220V/50Hz/1PH");
      expect(m.specification, m.name).toContain("Maximum water temperature: 60°C");
    }
    expect(DOMESTIC_MACHINES[0].specification.some((r) => r.startsWith("Compressor quantity"))).toBe(false);
    expect(DOMESTIC_MACHINES[1].specification).toContain("Compressor quantity: 1");
    expect(DOMESTIC_MACHINES.map((m) => m.specification.find((r) => r.startsWith("Net weight")))).toEqual(["Net weight: 60 kg", "Net weight: 64 kg", "Net weight: 89 kg"]);
  });

  it("have, for the 7 kW machine, the input power its sheet writes as \"1 .87\" (1.87)", () => {
    expect(DOMESTIC_MACHINES[1].inputPowerKw).toBe(1.87);
    expect(DOMESTIC_MACHINES[1].specification).toContain("Power input: 1.87 kW");
  });

  it("have the 10 kW EVI machine, which works down to -25°C and whose sheet prints its model code and a gross weight", () => {
    const [evi] = EVI_10_MACHINES;
    expect(EVI_10_MACHINES).toHaveLength(1);
    expect(evi.name).toBe("EVI Heat Pump 10 kW");
    expect(evi.modelCode).toBe("ARC/PW/EVI/10");
    expect(evi.modelCodeOnSheet).toBe(true);
    expect([evi.heatingCapacityKw, evi.inputPowerKw, evi.cop]).toEqual([10.3, 2.7, 3.81]);
    expect(evi.operatingRange).toBe("-25°C to 43°C");
    expect(evi.specification).toContain("Gross weight: 105 kg");
    expect(evi.specification.some((r) => r.startsWith("Net weight"))).toBe(false);
    expect(evi.specification.at(-1)).toMatch(/^Nominal test condition: /);
  });

  it("are found by their size, and bring the water heating line with their own temperature range", () => {
    const catalog = [...DOMESTIC_MACHINES, ...EVI_10_MACHINES].map(catalogProduct);
    expect(machinesByCapacity(catalog, 5).map((p) => p.name)).toEqual(["Domestic Heat Pump 5 kW"]);
    expect(machinesByCapacity(catalog, 10).map((p) => p.name).sort()).toEqual(["Domestic Heat Pump 10 kW", "EVI Heat Pump 10 kW"]);
    expect(machinesByCapacity(catalog, 10, ["evi"]).map((p) => p.name)).toEqual(["EVI Heat Pump 10 kW"]);
    const line = (name: string) => catalog.find((p) => p.name === name)?.line;
    expect(line("Domestic Heat Pump 7 kW")).toBe(
      "Supply of Hot Water Air source heat pump, Hot water system with microprocessor controller along with necessary accessories – Output: 6.8 kW, Input: 1.87 kW, working Temperature -7°C to 43°C",
    );
    expect(line("EVI Heat Pump 10 kW")).toContain("Output: 10.3 kW, Input: 2.7 kW, working Temperature -25°C to 43°C");
  });
});

describe.each([
  { migration: "20261212100100_seed_commercial_machines", machines: COMMERCIAL_MACHINES },
  { migration: "20261212100200_seed_evi_machines", machines: EVI_MACHINES },
  { migration: "20261214100100_seed_domestic_machines", machines: DOMESTIC_MACHINES },
  { migration: "20261214100200_seed_evi_10_machine", machines: EVI_10_MACHINES },
])("the migration $migration", ({ migration, machines }) => {
  const sql = fs.readFileSync(path.join(process.cwd(), "prisma/migrations", migration, "migration.sql"), "utf8");
  /** One machine of the VALUES list: ('id', 'name', 'code', 'category', kw, input, cop, 'refrigerant', 'compressor', 'exchanger', 'range', $spec$...$spec$). */
  const tuple =
    /\('([^']+)', '([^']+)', '([^']+)', '([^']+)', ([\d.]+), ([\d.]+), ([\d.]+), '([^']+)', '([^']+)', '([^']+)', '([^']+)', \$adreco_machine\$([\s\S]*?)\$adreco_machine\$\)/g;
  const tuples = [...sql.matchAll(tuple)];

  it("saves its machines, and each one is exactly what src/lib/builtin-machines.ts says", () => {
    expect(tuples).toHaveLength(machines.length);
    expect(sql.match(/\$adreco_machine\$/g)).toHaveLength(machines.length * 2);
    tuples.forEach((t, i) => {
      const m = machines[i];
      expect(
        { id: t[1], name: t[2], modelCode: t[3], category: t[4], kw: Number(t[5]), input: Number(t[6]), cop: Number(t[7]), refrigerant: t[8], compressor: t[9], exchanger: t[10], range: t[11], spec: t[12] },
        m.name,
      ).toEqual({
        id: m.id,
        name: m.name,
        modelCode: m.modelCode,
        category: m.category,
        kw: m.heatingCapacityKw,
        input: m.inputPowerKw,
        cop: m.cop,
        refrigerant: m.refrigerant,
        compressor: m.compressor,
        exchanger: m.heatExchanger,
        range: m.operatingRange,
        spec: builtinSpecificationText(m),
      });
    });
  });

  it("only adds a machine the catalog does not have: by model code, by name, or by category and capacity", () => {
    expect(sql).toMatch(/NOT EXISTS \(SELECT 1 FROM "Product" p WHERE lower\(btrim\(p\."modelCode"\)\) = lower\(m\."modelCode"\)\)/);
    expect(sql).toMatch(/NOT EXISTS \(SELECT 1 FROM "Product" p WHERE lower\(btrim\(p\."name"\)\) = lower\(m\."name"\)\)/);
    expect(sql).toMatch(/lower\(btrim\(coalesce\(p\."category", ''\)\)\) = lower\(m\."category"\)\s+AND abs\(coalesce\(p\."heatingCapacityKw", 0\) - m\."heatingCapacityKw"\) < 0\.005/);
    expect(sql).toMatch(/ON CONFLICT DO NOTHING\s+RETURNING "id"/);
  });

  it("starts a new machine like a product made on the new product page: two years' warranty, no stock, active, not a spare part", () => {
    expect(sql).toMatch(/m\."operatingRange", m\."specification", 24, 0, true,/);
    expect(sql).toMatch(/NOT p\."isSparePart"/);
    expect(sql).toMatch(/false, m\."heatingCapacityKw"/);
  });

  it("gives a machine that is already there its specification only when it has none, and changes nothing else on it", () => {
    const update = /UPDATE "Product" p\s+SET "specification" = m\."specification", "updatedAt" = \(now\(\) AT TIME ZONE 'utc'\)\s+FROM "machine" m\s+WHERE \(p\."specification" IS NULL OR p\."specification" ~ '\^\\s\*\$'\)/;
    expect(sql).toMatch(update);
    expect(sql.match(/\bUPDATE\b/g)).toHaveLength(1);
  });

  it("deletes and drops nothing, and is one statement, so that it needs no more right than writing to the product table", () => {
    const code = sql.replace(/\$adreco_machine\$[\s\S]*?\$adreco_machine\$/g, "''").replace(/^--.*$/gm, "");
    expect(code).not.toMatch(/\bDELETE\b|\bTRUNCATE\b|\bALTER\b|\bDROP\b|\bCREATE\b|\bTEMP(?:ORARY)?\b/i);
    expect(code.match(/;/g)).toHaveLength(1);
    expect(code.trimEnd().endsWith(";")).toBe(true);
  });

  it("writes only columns the Product model has", () => {
    const model = /model Product \{([\s\S]*?)\n\}/.exec(schema)?.[1] ?? "";
    const columns = /INSERT INTO "Product" \(([\s\S]*?)\)\s*SELECT/.exec(sql)?.[1].split(",").map((c) => c.trim().replace(/"/g, "")) ?? [];
    expect(columns.length).toBeGreaterThan(15);
    for (const column of columns) expect(model, column).toMatch(new RegExp(`^\\s+${column}\\s`, "m"));
    expect(model).toMatch(/^\s+specification\s+String\?/m);
  });

  it("comes after the migration that adds the column, and after the ones before it", () => {
    const names = fs.readdirSync(path.join(process.cwd(), "prisma/migrations")).filter((n) => /^\d{14}_/.test(n)).sort();
    expect(names.indexOf("20261212100000_product_specification")).toBeGreaterThan(names.indexOf("20261211090100_seed_standard_points"));
    expect(names.indexOf(migration)).toBeGreaterThan(names.indexOf("20261212100000_product_specification"));
  });
});

describe("the migration that adds the specification column", () => {
  it("only adds a nullable text column to the product table", () => {
    const column = fs.readFileSync(path.join(process.cwd(), "prisma/migrations/20261212100000_product_specification/migration.sql"), "utf8");
    const statements = column.split("\n").filter((l) => !l.startsWith("--") && l.trim() !== "");
    expect(statements).toEqual(['ALTER TABLE "Product" ADD COLUMN "specification" TEXT;']);
  });
});
