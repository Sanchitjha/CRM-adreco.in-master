import { describe, expect, it } from "vitest";
import { checkNextFollowUpDate, PAST_FOLLOW_UP_MESSAGE } from "./follow-up-date";

// 12:00 UTC on 2 December 2026 is 17:30 on the same day in India.
const NOON = new Date("2026-12-02T12:00:00.000Z");
// 20:00 UTC on 2 December is 01:30 on 3 December in India, where the new day has already begun.
const AFTER_INDIAN_MIDNIGHT = new Date("2026-12-02T20:00:00.000Z");

describe("checkNextFollowUpDate", () => {
  it("accepts no date at all", () => {
    expect(checkNextFollowUpDate("", NOON)).toEqual({ ok: true, date: null });
    expect(checkNextFollowUpDate("   ", NOON)).toEqual({ ok: true, date: null });
    expect(checkNextFollowUpDate(undefined, NOON)).toEqual({ ok: true, date: null });
    expect(checkNextFollowUpDate(null, NOON)).toEqual({ ok: true, date: null });
  });

  it("accepts today and later days, stored as UTC midnight of that day", () => {
    const todayResult = checkNextFollowUpDate("2026-12-02", NOON);
    expect(todayResult).toEqual({ ok: true, date: new Date("2026-12-02T00:00:00.000Z") });
    expect(checkNextFollowUpDate("2026-12-03", NOON)).toEqual({ ok: true, date: new Date("2026-12-03T00:00:00.000Z") });
    expect(checkNextFollowUpDate("2027-03-15", NOON).ok).toBe(true);
  });

  it("refuses a day that has already passed", () => {
    expect(checkNextFollowUpDate("2026-12-01", NOON)).toEqual({ ok: false, error: PAST_FOLLOW_UP_MESSAGE });
    expect(checkNextFollowUpDate("2025-01-01", NOON)).toEqual({ ok: false, error: PAST_FOLLOW_UP_MESSAGE });
  });

  it("counts the day in India, not in the server's time zone", () => {
    // It is already 3 December in India, so 2 December is yesterday there even though it is still the 2nd in UTC.
    expect(checkNextFollowUpDate("2026-12-02", AFTER_INDIAN_MIDNIGHT)).toEqual({ ok: false, error: PAST_FOLLOW_UP_MESSAGE });
    expect(checkNextFollowUpDate("2026-12-03", AFTER_INDIAN_MIDNIGHT).ok).toBe(true);
  });

  it("refuses text that is not a real date", () => {
    for (const text of ["tomorrow", "02-12-2026", "2026/12/05", "2026-13-01", "2026-02-31", "2026-12-5", "12345-01-01"]) {
      const result = checkNextFollowUpDate(text, NOON);
      expect(result.ok, text).toBe(false);
      if (!result.ok) expect(result.error).not.toBe(PAST_FOLLOW_UP_MESSAGE);
    }
  });

  it("refuses a date so far ahead that the year is probably a typo", () => {
    expect(checkNextFollowUpDate("2031-12-02", NOON).ok).toBe(true);
    const tooFar = checkNextFollowUpDate("2031-12-03", NOON);
    expect(tooFar.ok).toBe(false);
    expect(checkNextFollowUpDate("2062-01-01", NOON).ok).toBe(false);
  });
});
