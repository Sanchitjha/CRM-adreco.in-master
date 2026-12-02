import { describe, expect, it } from "vitest";
import { INDIAN_STATES, normaliseState } from "./indian-states";

describe("INDIAN_STATES", () => {
  it("lists the 28 states and 8 union territories once each, in alphabetical order", () => {
    expect(INDIAN_STATES).toHaveLength(36);
    expect(new Set(INDIAN_STATES).size).toBe(36);
    expect([...INDIAN_STATES]).toEqual([...INDIAN_STATES].sort((a, b) => a.localeCompare(b, "en")));
    for (const name of ["Rajasthan", "Maharashtra", "Delhi", "Ladakh", "Puducherry"]) expect(INDIAN_STATES).toContain(name);
  });
});

describe("normaliseState", () => {
  it("accepts every listed state however it is capitalised or spaced", () => {
    for (const state of INDIAN_STATES) {
      expect(normaliseState(state)).toBe(state);
      expect(normaliseState(`  ${state.toUpperCase()}  `)).toBe(state);
    }
    expect(normaliseState("tamil   nadu")).toBe("Tamil Nadu");
  });

  it("reads older names, short forms and postal abbreviations", () => {
    expect(normaliseState("Orissa")).toBe("Odisha");
    expect(normaliseState("Uttaranchal")).toBe("Uttarakhand");
    expect(normaliseState("Pondicherry")).toBe("Puducherry");
    expect(normaliseState("Tamilnadu")).toBe("Tamil Nadu");
    expect(normaliseState("New Delhi")).toBe("Delhi");
    expect(normaliseState("Delhi NCR")).toBe("Delhi");
    expect(normaliseState("J&K")).toBe("Jammu and Kashmir");
    expect(normaliseState("Jammu & Kashmir")).toBe("Jammu and Kashmir");
    expect(normaliseState("Andaman & Nicobar Islands")).toBe("Andaman and Nicobar Islands");
    expect(normaliseState("Dadra & Nagar Haveli")).toBe("Dadra and Nagar Haveli and Daman and Diu");
    expect(normaliseState("Daman and Diu")).toBe("Dadra and Nagar Haveli and Daman and Diu");
    expect(normaliseState("RJ")).toBe("Rajasthan");
    expect(normaliseState("mh")).toBe("Maharashtra");
    expect(normaliseState("UP")).toBe("Uttar Pradesh");
    expect(normaliseState("Chattisgarh")).toBe("Chhattisgarh");
  });

  it("returns null for anything that is not a state", () => {
    for (const text of ["", "   ", null, undefined, "Atlantis", "Jaipur", "Rajasthan 302017", "Pune, Maharashtra"]) {
      expect(normaliseState(text as string | null | undefined), String(text)).toBeNull();
    }
  });
});
