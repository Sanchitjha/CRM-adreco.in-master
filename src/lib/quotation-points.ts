/**
 * The points of a quotation, its terms and conditions, are kept as text with one line to a row. A row is a point, which
 * is numbered, or a heading such as "Payment", which is not: it is written "# Payment", and the points under it are
 * numbered from 1 again. A quotation written before points existed holds free text, so it still reads as a list. The
 * company's standard points are kept the same way and every new quotation starts with them.
 */

/** One row of the list: a heading, or a point. */
export type PointRow = { heading: boolean; text: string };

/** A number or bullet in front of a point, such as "1.", "2)", "-" or "•". The printed list numbers the points itself. */
const LEADING_MARK = /^\s*(?:\d{1,3}[.)]|[-•*])\s+/;

/** The "#" in front of a heading ("# Payment", also "## Payment"). Without a space after it ("#1 priority") it is part of a point. */
const HEADING_MARK = /^\s*#{1,6}(?:\s+|$)/;

/** The most points a quotation (or the standard list) can have, the most headings, and the longest point or heading. */
export const MAX_POINTS = 40;
export const MAX_HEADINGS = 20;
export const MAX_POINT_LENGTH = 500;

/** A row's words on one line: a line break inside a point becomes a space. */
const oneLine = (text: string) => text.replace(/\s*\r?\n\s*/g, " ").trim();

/**
 * The rows in a piece of text: one per line, with the numbers and bullets taken off the points, and blank lines dropped.
 * A heading keeps its words as they are, whatever they start with.
 */
export function pointRows(text: string | null | undefined): PointRow[] {
  const rows: PointRow[] = [];
  for (const line of (text ?? "").split(/\r?\n/)) {
    const heading = HEADING_MARK.test(line);
    const words = (heading ? line.replace(HEADING_MARK, "") : line.replace(LEADING_MARK, "")).trim();
    if (words !== "") rows.push({ heading, text: words });
  }
  return rows;
}

/** Rows as they are saved: one on each line, a heading with its "# ", empty rows dropped. */
export function pointsText(rows: readonly PointRow[]): string {
  return rows
    .map((row) => {
      const words = oneLine(row.text);
      // A point that starts with "# " would read back as a heading, so that mark is left off it.
      const body = row.heading ? words : words.replace(HEADING_MARK, "").trim();
      return body === "" ? "" : row.heading ? `# ${body}` : body;
    })
    .filter((line) => line !== "")
    .join("\n");
}

/** How many points and how many headings a list has (empty rows not counted). */
export function pointCounts(rows: readonly PointRow[]): { points: number; headings: number } {
  const kept = rows.filter((row) => oneLine(row.text) !== "");
  const headings = kept.filter((row) => row.heading).length;
  return { points: kept.length - headings, headings };
}

/** What is wrong with a list, or null when it is fine. */
export function pointsProblem(rows: readonly PointRow[]): string | null {
  const { points, headings } = pointCounts(rows);
  if (points > MAX_POINTS) return `Keep it to at most ${MAX_POINTS} points.`;
  if (headings > MAX_HEADINGS) return `Keep it to at most ${MAX_HEADINGS} headings.`;
  if (rows.some((row) => oneLine(row.text).length > MAX_POINT_LENGTH)) {
    return `Keep each point and heading under ${MAX_POINT_LENGTH} characters.`;
  }
  return null;
}

/** The number of each row among the points under its heading. A heading has none, and the count starts again after it. */
export function pointNumbers(rows: readonly PointRow[]): (number | null)[] {
  let count = 0;
  return rows.map((row) => {
    if (row.heading) {
      count = 0;
      return null;
    }
    count += 1;
    return count;
  });
}

/** What a row is called, for a screen reader and for its buttons, and whether it sits under a heading. */
export type RowName = { box: string; remove: string; toggle: string; underHeading: boolean };

/** A point is "Point 2", or "Point 2 under Payment" below a heading; a heading is "Heading 1". */
export function rowNames(rows: readonly PointRow[]): RowName[] {
  const numbers = pointNumbers(rows);
  const names: RowName[] = [];
  let headings = 0;
  let under = "";
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (row.heading) {
      headings += 1;
      under = row.text.trim() || `heading ${headings}`;
      names.push({
        box: `Heading ${headings}`,
        remove: `Remove heading ${headings}`,
        toggle: `Make heading ${headings} a point`,
        underHeading: false,
      });
    } else {
      const where = headings > 0 ? ` under ${under}` : "";
      names.push({
        box: `Point ${numbers[i]}${where}`,
        remove: `Remove point ${numbers[i]}${where}`,
        toggle: `Make point ${numbers[i]}${where} a heading`,
        underHeading: headings > 0,
      });
    }
  }
  return names;
}

/** The rows grouped as they are printed: the points before the first heading, then each heading with the points under it. */
export type PointSection = { heading: string | null; points: string[] };

export function pointSections(rows: readonly PointRow[]): PointSection[] {
  const sections: PointSection[] = [];
  for (const row of rows) {
    if (row.heading) {
      sections.push({ heading: row.text, points: [] });
    } else {
      if (sections.length === 0) sections.push({ heading: null, points: [] });
      sections[sections.length - 1].points.push(row.text);
    }
  }
  return sections;
}
