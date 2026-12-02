import { describe, expect, it } from "vitest";
import { leadsHref, NO_STATE, placeLabel, placeOptions, placeWhere, tidyAddress, tidyCity } from "./lead-location";

describe("tidyCity", () => {
  it("writes a city typed in one case with a capital at the start of each word", () => {
    expect(tidyCity("jaipur")).toBe("Jaipur");
    expect(tidyCity("JAIPUR")).toBe("Jaipur");
    expect(tidyCity("  navi   mumbai ")).toBe("Navi Mumbai");
    expect(tidyCity("NEW DELHI")).toBe("New Delhi");
    expect(tidyCity("kolkata-howrah")).toBe("Kolkata-Howrah");
  });

  it("keeps a city typed with its own capitals", () => {
    expect(tidyCity("Navi Mumbai")).toBe("Navi Mumbai");
    expect(tidyCity("S.A.S. Nagar (Mohali)")).toBe("S.A.S. Nagar (Mohali)");
    expect(tidyCity("Pune")).toBe("Pune");
  });

  it("turns nothing into null", () => {
    expect(tidyCity("")).toBeNull();
    expect(tidyCity("   ")).toBeNull();
    expect(tidyCity(null)).toBeNull();
    expect(tidyCity(undefined)).toBeNull();
  });
});

describe("tidyAddress", () => {
  it("trims, keeps line breaks inside and turns nothing into null", () => {
    expect(tidyAddress("  Plot 5, MIDC\nPune  ")).toBe("Plot 5, MIDC\nPune");
    expect(tidyAddress("   ")).toBeNull();
    expect(tidyAddress(undefined)).toBeNull();
  });
});

describe("placeLabel", () => {
  it("joins what is known", () => {
    expect(placeLabel({ city: "Jaipur", state: "Rajasthan" })).toBe("Jaipur, Rajasthan");
    expect(placeLabel({ city: "Jaipur", state: null })).toBe("Jaipur");
    expect(placeLabel({ city: null, state: "Rajasthan" })).toBe("Rajasthan");
    expect(placeLabel({})).toBe("");
  });
});

describe("placeWhere", () => {
  it("filters by a state, however the parameter is spelled", () => {
    expect(placeWhere("Rajasthan", undefined)).toEqual({ state: "Rajasthan" });
    expect(placeWhere("rajasthan", "")).toEqual({ state: "Rajasthan" });
    expect(placeWhere("RJ", null)).toEqual({ state: "Rajasthan" });
  });

  it("finds the leads with no state when asked for NO_STATE", () => {
    expect(placeWhere(NO_STATE, undefined)).toEqual({ state: null });
  });

  it("ignores a state that does not exist instead of matching nothing", () => {
    expect(placeWhere("Atlantis", undefined)).toEqual({});
    expect(placeWhere("", "")).toEqual({});
    expect(placeWhere(undefined, undefined)).toEqual({});
  });

  it("matches a city without regard to capitals, alone or with a state", () => {
    expect(placeWhere(undefined, " jaipur ")).toEqual({ city: { equals: "jaipur", mode: "insensitive" } });
    expect(placeWhere("Rajasthan", "Jaipur")).toEqual({
      state: "Rajasthan",
      city: { equals: "Jaipur", mode: "insensitive" },
    });
  });
});

describe("placeOptions", () => {
  const rows = [
    { state: "Rajasthan", city: "Jaipur", count: 5 },
    { state: "Rajasthan", city: "Jodhpur", count: 2 },
    { state: "Maharashtra", city: "Pune", count: 7 },
    { state: "Maharashtra", city: "pune", count: 1 },
    { state: "Maharashtra", city: null, count: 3 },
    { state: null, city: "Jaipur", count: 4 },
    { state: null, city: null, count: 10 },
  ];

  it("counts the leads of each state and the leads with none", () => {
    const options = placeOptions(rows);
    expect(options.states).toEqual([
      { name: "Maharashtra", count: 11 },
      { name: "Rajasthan", count: 7 },
    ]);
    expect(options.noState).toBe(14);
  });

  it("lists each city with its state, merging spellings that differ only in capitals", () => {
    const { cities } = placeOptions(rows);
    expect(cities).toEqual([
      { name: "Jaipur", state: null, count: 4 },
      { name: "Jaipur", state: "Rajasthan", count: 5 },
      { name: "Jodhpur", state: "Rajasthan", count: 2 },
      { name: "Pune", state: "Maharashtra", count: 8 },
    ]);
  });

  it("copes with no leads at all", () => {
    expect(placeOptions([])).toEqual({ states: [], noState: 0, cities: [] });
  });
});

describe("leadsHref", () => {
  it("builds the address of the leads page and leaves out what is empty", () => {
    expect(leadsHref({})).toBe("/leads");
    expect(leadsHref({ view: "table", state: "Rajasthan" })).toBe("/leads?view=table&state=Rajasthan");
    expect(leadsHref({ q: "hotel & spa", city: "Navi Mumbai", show: "existing" })).toBe(
      "/leads?q=hotel+%26+spa&show=existing&city=Navi+Mumbai",
    );
    expect(leadsHref({ q: "x", state: "Goa", city: "" }, "/leads/export")).toBe("/leads/export?q=x&state=Goa");
  });
});
