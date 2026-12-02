"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { MapPin } from "lucide-react";
import { leadsHref, NO_STATE, type PlaceOptions } from "@/lib/lead-location";

/**
 * The state and city filters of the leads page. Choosing a state lists the cities that have leads in it, and
 * choosing either one reloads the page with only the leads of that place (the search, the view and the tab stay).
 */
export function LeadLocationFilter({
  options,
  state,
  city,
  keep,
}: {
  options: PlaceOptions;
  /** The chosen state: "", NO_STATE or one of the states. */
  state: string;
  city: string;
  /** What else the page is showing, so that changing the filter does not change it. */
  keep: { q?: string; view?: string; show?: string };
}) {
  const router = useRouter();

  const stateChoices = [...options.states];
  // The chosen state stays selectable even when no lead in this list has it.
  if (state && state !== NO_STATE && !stateChoices.some((s) => s.name === state)) stateChoices.push({ name: state, count: 0 });
  stateChoices.sort((a, b) => a.name.localeCompare(b.name, "en"));

  // The cities of the chosen state; with no state chosen, every city once (one name in two states is listed once).
  const pool = state === "" ? options.cities : options.cities.filter((c) => (state === NO_STATE ? c.state === null : c.state === state));
  const merged = new Map<string, { name: string; count: number }>();
  for (const c of pool) {
    const known = merged.get(c.name.toLowerCase());
    if (known) known.count += c.count;
    else merged.set(c.name.toLowerCase(), { name: c.name, count: c.count });
  }
  if (city && !merged.has(city.toLowerCase())) merged.set(city.toLowerCase(), { name: city, count: 0 });
  const cityChoices = [...merged.values()].sort((a, b) => a.name.localeCompare(b.name, "en"));

  const go = (next: { state: string; city: string }) => router.push(leadsHref({ ...keep, ...next }));

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
        <MapPin className="size-3.5" />
        View leads of
      </span>

      <label htmlFor="filter-state" className="sr-only">
        State
      </label>
      <select
        id="filter-state"
        value={state}
        onChange={(event) => go({ state: event.target.value, city: "" })}
        className="select w-auto py-1.5 text-sm"
      >
        <option value="">All states</option>
        {stateChoices.map((s) => (
          <option key={s.name} value={s.name}>
            {s.name} ({s.count})
          </option>
        ))}
        {options.noState > 0 && <option value={NO_STATE}>No state saved ({options.noState})</option>}
      </select>

      <label htmlFor="filter-city" className="sr-only">
        City
      </label>
      <select
        id="filter-city"
        value={city}
        onChange={(event) => go({ state, city: event.target.value })}
        className="select w-auto py-1.5 text-sm"
      >
        <option value="">All cities</option>
        {cityChoices.map((c) => (
          <option key={c.name} value={c.name}>
            {c.name} ({c.count})
          </option>
        ))}
      </select>

      {(state !== "" || city !== "") && (
        <Link href={leadsHref(keep)} className="text-sm text-brand-600 hover:text-brand-700">
          Clear
        </Link>
      )}
      {state === "" && city === "" && options.noState > 0 && (
        <Link href={leadsHref({ ...keep, state: NO_STATE })} className="text-xs text-slate-400 hover:text-brand-600">
          {options.noState} without a state yet
        </Link>
      )}
    </div>
  );
}
