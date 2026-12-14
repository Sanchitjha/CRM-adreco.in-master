import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  HEAT_PUMP_TYPES,
  SELECTION_DEFAULTS,
  SELECTION_GROUP_KEYS,
  SELECTION_GROUP_META,
  emptySelectionLists,
  isCapacityGroup,
  normalizeCapacity,
} from "@/lib/selection-lists";

const MIGRATION = "20261212100300_seed_selection_options";
const MIGRATION_WH = "20261214100100_seed_water_heating_selection_options";
const sql = fs.readFileSync(path.join(process.cwd(), "prisma/migrations", MIGRATION, "migration.sql"), "utf8");
const sqlWh = fs.readFileSync(path.join(process.cwd(), "prisma/migrations", MIGRATION_WH, "migration.sql"), "utf8");
const ORIGINAL_GROUPS = SELECTION_GROUP_KEYS.filter(
  (g) => !["TANK_TEST_PRESSURE", "PUMP_MAKE", "PRESSURE_HEADER_TYPE", "PLUMBING_MOC", "PLUMBING_MAKE"].includes(g),
);
const WH_GROUPS = ["TANK_TEST_PRESSURE", "PUMP_MAKE", "PRESSURE_HEADER_TYPE", "PLUMBING_MOC", "PLUMBING_MAKE"] as const;

describe("the lists of the company's 'For CRM' sheet", () => {
  it("are the heat pump types and capacities the sheet gives, in its order", () => {
    expect(HEAT_PUMP_TYPES.map((t) => t.label)).toEqual(["Domestic", "Commercial", "EVI", "Swimming Pool", "R 290"]);
    expect(SELECTION_DEFAULTS.HP_CAP_DOMESTIC).toEqual(["3.5", "5", "7", "10"]);
    expect(SELECTION_DEFAULTS.HP_CAP_COMMERCIAL).toEqual(["10", "18", "23", "37", "47", "71", "88", "102", "172"]);
    expect(SELECTION_DEFAULTS.HP_CAP_EVI).toEqual(["10", "18", "36", "53", "86", "108", "172"]);
    expect(SELECTION_DEFAULTS.HP_CAP_POOL).toEqual(["11", "20", "22", "26", "33", "44", "52", "66", "75", "88", "100", "110", "121", "132", "145"]);
    expect(SELECTION_DEFAULTS.HP_CAP_R290).toEqual(["68", "140"]);
  });

  it("are the tank choices the sheet gives: material, insulation, cladding", () => {
    expect(SELECTION_DEFAULTS.TANK_MOC).toEqual(["MS", "SS 304", "SS 316", "Polyethylene/Polypropylene/Polyvinyl Chloride"]);
    expect(SELECTION_DEFAULTS.TANK_INSULATION).toEqual(["LRB 50 mm", "LRB 100 mm", "Puff 50 mm", "Nitrile 19 mm", "Nitrile 25 mm"]);
    expect(SELECTION_DEFAULTS.TANK_CLADDING).toEqual(["0.46 mm Aluminum Cladding", "0.38 mm Aluminum Cladding", "GI Cladding"]);
  });

  it("are the pipe choices the sheet gives: material, insulation, cladding, make", () => {
    expect(SELECTION_DEFAULTS.PIPE_MOC).toEqual(["CPVC", "PPR", "PVC", "SS 304", "MS"]);
    expect(SELECTION_DEFAULTS.PIPE_INSULATION).toEqual(["Nitrile 9 mm", "Nitrile 13 mm", "Nitrile 19 mm", "Black Tape"]);
    expect(SELECTION_DEFAULTS.PIPE_CLADDING).toEqual(["0.46 mm Aluminum Cladding", "0.38 mm Aluminum Cladding"]);
    expect(SELECTION_DEFAULTS.PIPE_MAKE).toEqual(["Supreme", "Prince", "Jindal", "SAIL"]);
  });

  it("have each type's capacity list among the groups, and a name under Settings for every group", () => {
    expect(HEAT_PUMP_TYPES.every((t) => SELECTION_GROUP_KEYS.includes(t.group))).toBe(true);
    expect(SELECTION_GROUP_KEYS).toHaveLength(17);
    for (const group of SELECTION_GROUP_KEYS) {
      expect(SELECTION_GROUP_META[group].label, group).not.toBe("");
      expect(SELECTION_GROUP_META[group].placeholder, group).not.toBe("");
      expect(new Set(SELECTION_DEFAULTS[group]).size, `${group} has no value twice`).toBe(SELECTION_DEFAULTS[group].length);
    }
  });

  it("start empty when there is nothing saved", () => {
    const lists = emptySelectionLists();
    expect(Object.keys(lists).sort()).toEqual([...SELECTION_GROUP_KEYS].sort());
    expect(Object.values(lists).every((l) => l.length === 0)).toBe(true);
  });
});

describe("capacities typed under Settings", () => {
  it("are tidied to a plain number of kW", () => {
    expect(normalizeCapacity("52")).toBe("52");
    expect(normalizeCapacity(" 7,5 ")).toBe("7.5");
    expect(normalizeCapacity("3.5 kW")).toBe("3.5");
    expect(normalizeCapacity("120KW")).toBe("120");
    expect(normalizeCapacity("012")).toBe("12");
  });

  it("are refused when they are not a size", () => {
    for (const bad of ["", "abc", "0", "-5", "5 kWh", "1e3", "10000.5", "12 kW heat pump"]) expect(normalizeCapacity(bad), bad).toBeNull();
  });

  it("belong to the five heat pump groups only", () => {
    expect(SELECTION_GROUP_KEYS.filter(isCapacityGroup)).toEqual(HEAT_PUMP_TYPES.map((t) => t.group));
    expect(isCapacityGroup("TANK_MOC")).toBe(false);
    expect(isCapacityGroup("WARRANTY_PERIOD")).toBe(false);
  });
});

describe(`the migration ${MIGRATION}`, () => {
  const tuples = [...sql.matchAll(/\('(seed-[^']+)', '([A-Z0-9_]+)', '([^']*)', (\d+), (true|false)\)/g)];

  it("saves every value of every list, in the order of the lists", () => {
    const expected = ORIGINAL_GROUPS.flatMap((group) => SELECTION_DEFAULTS[group].map((value, i) => [`seed-${group}-${i + 1}`, group, value, String(i + 1), "true"]));
    expect(tuples.map((t) => t.slice(1))).toEqual(expected);
    expect(tuples).toHaveLength(64);
  });

  it("makes a value once and never replaces or removes one", () => {
    expect(new Set(tuples.map((t) => t[1])).size).toBe(tuples.length);
    expect(sql).toMatch(/INSERT INTO "SettingOption" \("id", "group", "value", "sortOrder", "active"\)/);
    expect(sql).toMatch(/ON CONFLICT DO NOTHING;\s*$/);
    const code = sql.replace(/^--.*$/gm, "");
    expect(code).not.toMatch(/\bUPDATE\b|\bDELETE\b|\bDROP\b|\bALTER\b|\bTRUNCATE\b/i);
    expect(code.match(/;/g)).toHaveLength(1);
  });

  it("writes only groups that are Settings pick-lists", () => {
    expect(new Set(tuples.map((t) => t[2]))).toEqual(new Set(ORIGINAL_GROUPS));
  });
});

describe(`the migration ${MIGRATION_WH}`, () => {
  const tuples = [...sqlWh.matchAll(/\('(seed-[^']+)', '([A-Z0-9_]+)', '([^']*)', (\d+), (true|false)\)/g)];

  it("saves all Water Heating pick-list values in order", () => {
    const expected = WH_GROUPS.flatMap((group) => SELECTION_DEFAULTS[group].map((value, i) => [`seed-${group}-${i + 1}`, group, value, String(i + 1), "true"]));
    expect(tuples.map((t) => t.slice(1))).toEqual(expected);
  });
});
