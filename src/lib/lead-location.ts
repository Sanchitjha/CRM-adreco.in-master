import type { Prisma } from "@prisma/client";
import { normaliseState } from "@/lib/indian-states";

/** The value of the state filter that finds the leads that have no state saved yet. */
export const NO_STATE = "none";

/**
 * A city as it is saved: spaces tidied, and "jaipur" or "JAIPUR" written as "Jaipur" so that one city does not appear
 * under several spellings in the filter. A city typed with its own capitals ("Navi Mumbai", "S.A.S. Nagar") is kept.
 */
export function tidyCity(value: string | null | undefined): string | null {
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  if (text === "") return null;
  const letters = text.replace(/[^A-Za-z]/g, "");
  const mixed = letters !== letters.toLowerCase() && letters !== letters.toUpperCase();
  if (mixed) return text;
  return text.toLowerCase().replace(/(^|[\s\-(])([a-z])/g, (_match, before: string, letter: string) => before + letter.toUpperCase());
}

/** A free-text address as it is saved: trimmed, and nothing at all becomes null. */
export function tidyAddress(value: string | null | undefined): string | null {
  const text = (value ?? "").trim();
  return text === "" ? null : text;
}

/** "Jaipur, Rajasthan", "Jaipur", "Rajasthan" or "" for what is saved about where a lead is. */
export function placeLabel(place: { city?: string | null; state?: string | null }): string {
  return [place.city, place.state].filter(Boolean).join(", ");
}

/**
 * The leads of one state and/or one city, from the `state` and `city` parameters of the leads page. A state that is
 * not one of the Indian states is ignored rather than matching nothing, and the city is matched without regard to
 * capitals.
 */
export function placeWhere(state: string | null | undefined, city: string | null | undefined): Prisma.LeadWhereInput {
  const where: Prisma.LeadWhereInput = {};
  if (state === NO_STATE) {
    where.state = null;
  } else {
    const known = normaliseState(state);
    if (known) where.state = known;
  }
  const cityText = (city ?? "").trim();
  if (cityText !== "") where.city = { equals: cityText, mode: "insensitive" };
  return where;
}

export type PlaceRow = { state: string | null; city: string | null; count: number };
export type PlaceOptions = {
  /** The states that have at least one lead, with how many. */
  states: { name: string; count: number }[];
  /** Leads with no state saved. */
  noState: number;
  /** Each city with its state, so the city list can follow the chosen state. */
  cities: { name: string; state: string | null; count: number }[];
};

/** What the state and city filters offer, worked out from how many leads there are for each state and city. */
export function placeOptions(rows: PlaceRow[]): PlaceOptions {
  const states = new Map<string, number>();
  const cities = new Map<string, { name: string; state: string | null; count: number }>();
  let noState = 0;

  for (const row of rows) {
    if (row.state) states.set(row.state, (states.get(row.state) ?? 0) + row.count);
    else noState += row.count;

    if (row.city) {
      const id = `${row.state ?? ""}|${row.city.toLowerCase()}`;
      const known = cities.get(id);
      if (known) known.count += row.count;
      else cities.set(id, { name: row.city, state: row.state, count: row.count });
    }
  }

  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "en");
  // Two cities of the same name in different states (there are several Aurangabads) are told apart by their state.
  const byCity = (a: { name: string; state: string | null }, b: { name: string; state: string | null }) =>
    byName(a, b) || (a.state ?? "").localeCompare(b.state ?? "", "en");
  return {
    states: [...states].map(([name, count]) => ({ name, count })).sort(byName),
    noState,
    cities: [...cities.values()].sort(byCity),
  };
}

/** The address of the leads page for a set of search parameters; parameters that are empty are left out. */
export function leadsHref(
  params: { q?: string; view?: string; show?: string; state?: string; city?: string },
  base = "/leads",
): string {
  const query = new URLSearchParams();
  for (const name of ["q", "view", "show", "state", "city"] as const) {
    const value = params[name];
    if (value) query.set(name, value);
  }
  const text = query.toString();
  return text ? `${base}?${text}` : base;
}
