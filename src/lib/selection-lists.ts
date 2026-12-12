/**
 * The pick-lists of the step-by-step item picker on a quotation, as the company's "For CRM" sheet gives them.
 *
 * The sheet says what is chosen after what: a heat pump is a type (Domestic, Commercial, EVI, Swimming Pool, R 290) and then a
 * capacity from that type's list; a tank is a material (MOC), a thickness, a capacity, its insulation (two or three can be
 * chosen together) and its cladding; a pipe is a material, a diameter, its insulation, its cladding and its make. The lists
 * below are what the sheet has. They are saved as editable pick-lists under Settings by the migration
 * 20261212100300_seed_selection_options (a test keeps the two equal), so the company can add a make or a capacity itself; the
 * thickness, the tank capacity and the pipe diameter have no list on the sheet and are typed.
 *
 * Kept free of the database and of React so that the picker's rules can be tested on their own.
 */

/** The heat pump types of the sheet, in its order, each with the pick-list of its capacities. */
export const HEAT_PUMP_TYPES = [
  { key: "DOMESTIC", label: "Domestic", name: "Domestic Heat Pump", group: "HP_CAP_DOMESTIC" },
  { key: "COMMERCIAL", label: "Commercial", name: "Commercial Heat Pump", group: "HP_CAP_COMMERCIAL" },
  { key: "EVI", label: "EVI", name: "EVI Heat Pump", group: "HP_CAP_EVI" },
  { key: "POOL", label: "Swimming Pool", name: "Swimming Pool Heat Pump", group: "HP_CAP_POOL" },
  { key: "R290", label: "R 290", name: "R 290 Heat Pump", group: "HP_CAP_R290" },
] as const;

export type HeatPumpTypeKey = (typeof HEAT_PUMP_TYPES)[number]["key"];

/** What the sheet lists, group by group, in the order of the sheet. A capacity is a number of kW written as text. */
export const SELECTION_DEFAULTS = {
  HP_CAP_DOMESTIC: ["3.5", "5", "7", "10"],
  HP_CAP_COMMERCIAL: ["10", "18", "23", "37", "47", "71", "88", "102", "172"],
  HP_CAP_EVI: ["10", "18", "36", "53", "86", "108", "172"],
  HP_CAP_POOL: ["11", "20", "22", "26", "33", "44", "52", "66", "75", "88", "100", "110", "121", "132", "145"],
  HP_CAP_R290: ["68", "140"],
  TANK_MOC: ["MS", "SS 304", "SS 316", "Polyethylene/Polypropylene/Polyvinyl Chloride"],
  TANK_INSULATION: ["LRB 50 mm", "LRB 100 mm", "Puff 50 mm", "Nitrile 19 mm", "Nitrile 25 mm"],
  TANK_CLADDING: ["0.46 mm Aluminum Cladding", "0.38 mm Aluminum Cladding", "GI Cladding"],
  PIPE_MOC: ["CPVC", "PPR", "PVC", "SS 304", "MS"],
  PIPE_INSULATION: ["Nitrile 9 mm", "Nitrile 13 mm", "Nitrile 19 mm", "Black Tape"],
  PIPE_CLADDING: ["0.46 mm Aluminum Cladding", "0.38 mm Aluminum Cladding"],
  PIPE_MAKE: ["Supreme", "Prince", "Jindal", "SAIL"],
} as const;

export type SelectionGroup = keyof typeof SELECTION_DEFAULTS;
export const SELECTION_GROUP_KEYS = Object.keys(SELECTION_DEFAULTS) as SelectionGroup[];

/** The pick-lists as the picker uses them: the active values of each group, in the order set under Settings. */
export type SelectionLists = Record<SelectionGroup, string[]>;

/** Lists with nothing in them (the picker then asks for the value to be typed). */
export const emptySelectionLists = (): SelectionLists =>
  Object.fromEntries(SELECTION_GROUP_KEYS.map((g) => [g, [] as string[]])) as unknown as SelectionLists;

/** How each group is named under Settings, Pick-lists. */
export const SELECTION_GROUP_META: Record<SelectionGroup, { label: string; description: string; placeholder: string }> = {
  HP_CAP_DOMESTIC: {
    label: "Domestic heat pump capacities (kW)",
    description: "Offered when a domestic heat pump is chosen step by step on a quotation.",
    placeholder: "e.g. 12",
  },
  HP_CAP_COMMERCIAL: {
    label: "Commercial heat pump capacities (kW)",
    description: "Offered when a commercial heat pump is chosen step by step on a quotation.",
    placeholder: "e.g. 52",
  },
  HP_CAP_EVI: {
    label: "EVI heat pump capacities (kW)",
    description: "Offered when an EVI heat pump is chosen step by step on a quotation.",
    placeholder: "e.g. 30",
  },
  HP_CAP_POOL: {
    label: "Swimming pool heat pump capacities (kW)",
    description: "Offered when a swimming pool heat pump is chosen step by step on a quotation.",
    placeholder: "e.g. 160",
  },
  HP_CAP_R290: {
    label: "R 290 heat pump capacities (kW)",
    description: "Offered when an R 290 heat pump is chosen step by step on a quotation.",
    placeholder: "e.g. 100",
  },
  TANK_MOC: { label: "Tank materials (MOC)", description: "First step of a tank on a quotation.", placeholder: "e.g. SS 202" },
  TANK_INSULATION: {
    label: "Tank insulation",
    description: "Two or three can be chosen together for one tank.",
    placeholder: "e.g. PUF 75 mm",
  },
  TANK_CLADDING: { label: "Tank cladding", description: "Last step of a tank on a quotation.", placeholder: "e.g. SS Cladding" },
  PIPE_MOC: { label: "Pipe materials (MOC)", description: "First step of a pipe on a quotation.", placeholder: "e.g. UPVC" },
  PIPE_INSULATION: {
    label: "Pipe insulation",
    description: "Two or three can be chosen together for one pipe.",
    placeholder: "e.g. Nitrile 25 mm",
  },
  PIPE_CLADDING: { label: "Pipe cladding", description: "Offered for a pipe on a quotation.", placeholder: "e.g. GI Cladding" },
  PIPE_MAKE: { label: "Pipe makes", description: "Last step of a pipe on a quotation.", placeholder: "e.g. Astral" },
};

/** True for the five capacity lists (their values are numbers of kW). */
export const isCapacityGroup = (group: string): boolean => group.startsWith("HP_CAP_");

/** A capacity typed under Settings ("52", "7,5", "3.5 kW") as the text that is kept ("52", "7.5", "3.5"); null when it is not a size. */
export function normalizeCapacity(text: string): string | null {
  const match = /^\s*(\d+(?:[.,]\d+)?)\s*(?:kw)?\s*$/i.exec(text);
  if (!match) return null;
  const value = Number(match[1].replace(",", "."));
  return Number.isFinite(value) && value > 0 && value <= 10000 ? String(value) : null;
}
