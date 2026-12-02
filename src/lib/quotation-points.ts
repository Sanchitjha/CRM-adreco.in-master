/**
 * The points of a quotation, its terms and conditions, are kept as text with one point to a line. A quotation written
 * before points existed holds free text, so it still reads as a list. The company's standard points are kept the same
 * way and every new quotation starts with them.
 */

/** A number or bullet in front of a line, such as "1.", "2)", "-" or "•". The printed list numbers the points itself. */
const LEADING_MARK = /^\s*(?:\d{1,3}[.)]|[-•*])\s+/;

/** The most points a quotation (or the standard list) can have, and the longest one. */
export const MAX_POINTS = 40;
export const MAX_POINT_LENGTH = 500;

/** The points in a piece of text: one per line, numbers and bullets taken off, blank lines dropped. */
export function splitPoints(text: string | null | undefined): string[] {
  return (text ?? "")
    .split(/\r?\n/)
    .map((line) => line.replace(LEADING_MARK, "").trim())
    .filter((line) => line !== "");
}

/** Points as they are saved: one on each line (a line break inside a point becomes a space), empty ones dropped. */
export function joinPoints(points: readonly string[]): string {
  return points
    .map((point) => point.replace(/\s*\r?\n\s*/g, " ").trim())
    .filter((point) => point !== "")
    .join("\n");
}

/** What is wrong with a list of points, or null when it is fine. */
export function pointsProblem(points: readonly string[]): string | null {
  const kept = points.map((p) => p.trim()).filter((p) => p !== "");
  if (kept.length > MAX_POINTS) return `Keep it to at most ${MAX_POINTS} points.`;
  if (kept.some((p) => p.length > MAX_POINT_LENGTH)) return `Keep each point under ${MAX_POINT_LENGTH} characters.`;
  return null;
}
