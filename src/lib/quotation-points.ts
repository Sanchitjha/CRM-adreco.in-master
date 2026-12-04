/**
 * The points of a quotation, its terms and conditions, are kept as text with one entry to a line. An entry is a point
 * or a heading that groups the points under it ("Payment", then its points). A heading is a line that starts with "# ";
 * every other line is a point. A heading is never counted as a point, and the numbering starts again at 1 under each
 * heading. A quotation written before points existed holds free text, so it still reads as a list. The company's
 * standard points are kept the same way and every new quotation starts with them.
 */

/** One entry of the list: a point, or a heading over the points that follow it. */
export type PointEntry = { heading: boolean; text: string };

/** A heading and the points under it. The points that come before any heading have no heading. */
export type PointSection = { heading: string | null; points: string[] };

/** A number or bullet in front of a line, such as "1.", "2)", "-" or "•". The printed list numbers the points itself. */
const LEADING_MARK = /^\s*(?:\d{1,3}[.)]|[-•*])\s+/;

/** The "# " in front of a heading line. It needs a space after it, so "#1 priority" stays a point. */
const HEADING_MARK = /^\s*#{1,3}\s+/;

/** The most points a quotation (or the standard list) can have, how many headings, and the longest of either. */
export const MAX_POINTS = 40;
export const MAX_HEADINGS = 20;
export const MAX_POINT_LENGTH = 500;

/** Whether typed text starts like a heading ("# Payment"), which is how a heading is written in plain text. */
export function startsHeading(text: string): boolean {
  return HEADING_MARK.test(text);
}

/** The text without the "# ". */
export function withoutHeadingMark(text: string): string {
  return text.replace(HEADING_MARK, "");
}

/** One line of text as an entry, or null when nothing is left of it. */
function parseLine(line: string): PointEntry | null {
  if (/^\s*#+\s*$/.test(line)) return null; // a heading mark with no words
  if (startsHeading(line)) {
    const text = withoutHeadingMark(line).trim();
    return text === "" ? null : { heading: true, text };
  }
  const text = line.replace(LEADING_MARK, "").trim();
  return text === "" ? null : { heading: false, text };
}

/** The entries in a piece of text: one per line, numbers and bullets taken off the points, blank lines dropped. */
export function splitPoints(text: string | null | undefined): PointEntry[] {
  return (text ?? "")
    .split(/\r?\n/)
    .map(parseLine)
    .filter((entry): entry is PointEntry => entry !== null);
}

/** Entries as they are saved: one on each line, a heading with its "# " (a line break inside an entry becomes a space), empty ones dropped. */
export function joinPoints(entries: readonly PointEntry[]): string {
  return entries
    .map((entry) => ({ heading: entry.heading, text: entry.text.replace(/\s*\r?\n\s*/g, " ").trim() }))
    .filter((entry) => entry.text !== "")
    .map((entry) => (entry.heading ? `# ${entry.text}` : entry.text))
    .join("\n");
}

/** The text grouped under its headings, for showing it: points before the first heading, then each heading with its points. */
export function groupPoints(text: string | null | undefined): PointSection[] {
  const sections: PointSection[] = [];
  for (const entry of splitPoints(text)) {
    if (entry.heading) {
      sections.push({ heading: entry.text, points: [] });
    } else if (sections.length === 0) {
      sections.push({ heading: null, points: [entry.text] });
    } else {
      sections[sections.length - 1].points.push(entry.text);
    }
  }
  return sections;
}

/** The number of each entry as it is printed: points count from 1 again under every heading, and a heading has none. */
export function pointNumbers(entries: readonly PointEntry[]): (number | null)[] {
  let n = 0;
  return entries.map((entry) => {
    if (entry.heading) {
      n = 0;
      return null;
    }
    n += 1;
    return n;
  });
}

/** What is wrong with a list, or null when it is fine. */
export function pointsProblem(entries: readonly PointEntry[]): string | null {
  const kept = entries.map((e) => ({ heading: e.heading, text: e.text.trim() })).filter((e) => e.text !== "");
  if (kept.filter((e) => !e.heading).length > MAX_POINTS) return `Keep it to at most ${MAX_POINTS} points.`;
  if (kept.filter((e) => e.heading).length > MAX_HEADINGS) return `Keep it to at most ${MAX_HEADINGS} headings.`;
  if (kept.some((e) => e.text.length > MAX_POINT_LENGTH)) return `Keep each point and heading under ${MAX_POINT_LENGTH} characters.`;
  return null;
}
