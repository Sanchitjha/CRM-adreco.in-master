import { parseDateInput, today } from "@/lib/dates";

export const PAST_FOLLOW_UP_MESSAGE = "The next follow-up date cannot be in the past. Choose today or a later date.";
const NOT_A_DATE_MESSAGE = "Enter the next follow-up date as a real date.";
const TOO_FAR_MESSAGE = "That follow-up date is too far ahead. Check the year.";

/** A typo such as 2062 for 2026 is caught by not accepting a follow-up further ahead than this. */
const MAX_YEARS_AHEAD = 5;

export type NextFollowUpDate = { ok: true; date: Date | null } | { ok: false; error: string };

/**
 * Checks the "next follow-up date" typed on a lead ("YYYY-MM-DD" from a date field, or blank for none).
 *
 * A follow-up is something still to be done, so today or a later day is accepted and an earlier day is not. "Today"
 * is the Indian calendar day, whatever time zone the server runs in, and the date is returned as UTC midnight of that
 * day, which is how date-only values are stored everywhere else.
 */
export function checkNextFollowUpDate(value: string | null | undefined, now: Date = new Date()): NextFollowUpDate {
  const text = (value ?? "").trim();
  if (text === "") return { ok: true, date: null };

  const date = parseDateInput(text);
  // 31 February would roll over into March, so make sure the day survived the round trip.
  if (!date || date.toISOString().slice(0, 10) !== text) return { ok: false, error: NOT_A_DATE_MESSAGE };

  const start = today(now);
  if (date.getTime() < start.getTime()) return { ok: false, error: PAST_FOLLOW_UP_MESSAGE };

  const limit = new Date(start.getTime());
  limit.setUTCFullYear(limit.getUTCFullYear() + MAX_YEARS_AHEAD);
  if (date.getTime() > limit.getTime()) return { ok: false, error: TOO_FAR_MESSAGE };

  return { ok: true, date };
}
