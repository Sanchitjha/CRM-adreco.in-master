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

/**
 * The most points a quotation (or the standard list, or a machine's list) can have, the most headings, and the longest
 * point or heading. A quotation holds the standard points and those of every machine on it, so there is room for several.
 */
export const MAX_POINTS = 100;
export const MAX_HEADINGS = 30;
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

/* ---------------------------------------------------------------------------------------------------------------
 * Points pasted from a document
 * ------------------------------------------------------------------------------------------------------------- */

/**
 * A mark in front of a line copied from a document: a number or letter ("1.", "2)", "a)", "(iii)"), or a bullet as Word
 * and PDFs write it ("•", "·", "▪", "-", "–"), then a space or a tab. A number may also run into the words ("8.Legal
 * Jurisdiction", as typed without a space), but not into another figure ("2.5 kW"). Only used on a paste, where the lines
 * come from outside; typed text keeps the narrower LEADING_MARK.
 */
const PASTED_MARK = /^\s*(?:(?:\d{1,3}[.)]|\(?[a-zA-Z]{1,3}\)|\(\d{1,3}\)|[-*•·▪●○■□–—]|o(?=\t))\s+|\d{1,3}[.)](?=[A-Za-z]))/;

/** A line's words as the paste compares them: no mark in front, no colon at the end, one space between words, lower case. */
export function pasteKey(line: string): string {
  return line
    .replace(HEADING_MARK, "")
    .replace(PASTED_MARK, "")
    .replace(/\s+/g, " ")
    .replace(/\s*:$/, "")
    .trim()
    .toLowerCase();
}

/** Small words that stay lower case inside a title: "Terms and Conditions", "Scope of Supply". */
const SMALL_WORDS = new Set(["and", "or", "of", "the", "for", "to", "in", "on", "with", "by", "a", "an", "at", "as", "per", "&"]);

/** Whether a short line is written like a title: "Payment", "Payment Terms", "Terms and Conditions". No figures, no full stop. */
function looksLikeTitle(words: string): boolean {
  if (words.length > 45 || /\d/.test(words) || /[.,;!?]$/.test(words)) return false;
  const tokens = words.split(/\s+/);
  if (tokens.length > 5) return false;
  const significant = tokens.filter((token) => !SMALL_WORDS.has(token.toLowerCase()));
  return significant.length > 0 && significant.every((token) => /^[(A-Z&]/.test(token));
}

/** Whether a line is written in capitals, as headings often are: "PAYMENT TERMS". */
function isShouted(words: string): boolean {
  return words.length <= 60 && /[A-Z]{3}/.test(words) && !/[a-z]/.test(words) && !/[.,;]$/.test(words);
}

/**
 * Whether a line is written like a longer title: "Advance Payment & Payment delay clause", "Scope of work for the Client".
 * Up to nine words, no figures, nothing like a full stop or a colon at the end, and it starts with a capital. Only used
 * together with what comes next, since on its own such a line could just as well be a point.
 */
function looksLikeLongTitle(words: string): boolean {
  if (words.length > 60 || /\d/.test(words) || /[.,;:!?]$/.test(words)) return false;
  return words.split(/\s+/).length <= 9 && /^[(A-Z&]/.test(words);
}

/** The number a pasted line starts with ("3. Delivery", "(3) Delivery"), or null when it has none. */
function markNumber(line: string): number | null {
  const match = /^\s*\(?(\d{1,3})[.)]/.exec(line);
  return match ? Number(match[1]) : null;
}

/** A pasted line and how far in it starts. */
type PastedItem = { line: string; indent: number };

/** A line that is no text: a row of dots or dashes between two parts of a page, or a page number on its own. */
function isDecoration(line: string): boolean {
  return /^[\s.…_\-–—=*~|\\/·•]+$/.test(line) || /^\d{1,3}$/.test(line);
}

/** A line that cannot be the end of a sentence: it stops on a comma, or on a word that needs another after it ("In case of"). */
const UNFINISHED =
  /(?:,|\b(?:of|and|or|the|a|an|to|in|on|for|with|by|at|as|from|that|which|is|are|be|shall|will|than))$/i;

/**
 * Puts together the lines that belong to the one before them, as a copy from a PDF or a document breaks them up: a line
 * that continues a long line that did not end (a wrapped line: it starts in lower case, or the line before it stops on a
 * word that needs another after it), and a second line of a numbered point that sits before the next number ("2. Plumbing
 * between the tank and the heat pump." then "In case of a pool: ..." then "3. ..."). Marked lines, headings and everything
 * else are left as they are. A wrapped line that goes on with a capital letter after a line that ends like a complete
 * phrase ("... as agreed. However, Adreco" then "Engineering ...") cannot be told from a new point, and stays one.
 */
function joinWrapped(items: PastedItem[]): PastedItem[] {
  const joined: PastedItem[] = [];
  items.forEach((item, i) => {
    const previous = joined[joined.length - 1];
    const marked = PASTED_MARK.test(`${item.line} `) || HEADING_MARK.test(item.line);
    if (previous && !marked && !HEADING_MARK.test(previous.line)) {
      const unended = previous.line.length >= 70 && !/[.!?:;]$/.test(previous.line);
      const wrapped =
        unended && (/^[a-z]/.test(item.line) || (UNFINISHED.test(previous.line) && !looksLikeTitle(item.line) && !isShouted(item.line)));
      const before = markNumber(previous.line);
      const after = markNumber(items[i + 1]?.line ?? "");
      const second = before !== null && after === before + 1 && /[.!?)]$/.test(previous.line) && /[.!?)]$/.test(item.line);
      if (wrapped || second) {
        previous.line = `${previous.line} ${item.line}`;
        return;
      }
    }
    joined.push({ ...item });
  });
  return joined;
}

/** What a paste turned into, and how many of each, so that the person can be told. */
export type PastedRows = { rows: PointRow[]; headings: number; points: number };

/** The kind of mark a pasted line starts with: a number ("1.", "(2)"), a letter ("a)", "(iii)"), a bullet ("•", "-", "o") or none. */
type MarkKind = "number" | "letter" | "bullet" | "none";

function markKind(spaced: string): MarkKind {
  if (/^\s*(?:(?:\d{1,3}[.)]|\(\d{1,3}\))\s+|\d{1,3}[.)](?=[A-Za-z]))/.test(spaced)) return "number";
  if (/^\s*\(?[a-zA-Z]{1,3}\)\s+/.test(spaced)) return "letter";
  return PASTED_MARK.test(spaced) ? "bullet" : "none";
}

/** How far in a pasted line starts: its spaces, a tab counting as four. Word and Google Docs indent the lines of a nested list this way. */
function indentOf(raw: string): number {
  return (/^[ \t ]*/.exec(raw)?.[0] ?? "").replace(/\t/g, "    ").length;
}

/**
 * Turns several lines pasted from a document into rows, picking out the headings so that each heading and each line does
 * not become a point. A line is a heading when it starts with "# ", ends with a colon ("Payment terms:"), is written in
 * capitals, is in bold (`bold` holds the pasted document's bold lines as pasteKey gives them, when the clipboard carried
 * them), or, when there is no bold to go by, is a short title such as "Payment" or "Terms and Conditions" with something
 * after it, a numbered title whose lines under it are marked another way ("1. Payment Terms" with "a) 50% advance" below),
 * or a line with more deeply indented, marked lines under it (a nested list), or a longer title that has its paragraph or
 * its numbered list right under it ("2. Advance Payment & Payment delay clause", "Scope of work for the Client"). Lines
 * that a PDF or a document broke up are put together first (a wrapped line, a numbered point's second line), and a row of
 * dots or a page number on its own is left out. Everything else is a point, with its number or bullet taken off. The person
 * can still turn any row either way.
 */
export function rowsFromPastedText(text: string, bold?: ReadonlySet<string>): PastedRows {
  const items = joinWrapped(
    text
      .split(/\r?\n/)
      .map((raw) => ({ line: raw.trim(), indent: indentOf(raw) }))
      .filter((item) => item.line !== "" && !isDecoration(item.line)),
  );
  const lines = items.map((item) => item.line);

  // Bold is a good guide when some lines are bold and some are not; a document that is all bold, mostly bold or has none says nothing.
  const boldCount = bold ? lines.filter((line) => bold.has(pasteKey(line))).length : 0;
  const boldLines =
    bold !== undefined && boldCount > 0 && boldCount < lines.length && (lines.length <= 4 || boldCount <= lines.length * 0.6)
      ? bold
      : undefined;

  const rows: PointRow[] = [];
  lines.forEach((line, i) => {
    if (HEADING_MARK.test(line)) {
      const words = line.replace(HEADING_MARK, "").trim();
      if (words !== "") rows.push({ heading: true, text: words });
      return;
    }
    // (A space is added so that a line that is only a bullet or a number counts as marked, and comes to nothing.)
    const spaced = `${line} `;
    const marked = PASTED_MARK.test(spaced);
    const words = (marked ? spaced.replace(PASTED_MARK, "") : line).replace(/\s+/g, " ").trim();
    if (words === "") return;

    const colon = /:$/.test(words) && words.length <= 80;
    const inBold = boldLines !== undefined && words.length <= 80 && boldLines.has(pasteKey(line));
    const title = boldLines === undefined && !marked && i < lines.length - 1 && looksLikeTitle(words);

    // What follows says more about a marked line: a numbered title with differently marked lines under it, or a line with
    // marked lines indented under it, is a heading. Only when there is no bold to go by, and never for the last line.
    const next = boldLines === undefined ? items[i + 1] : undefined;
    const nextKind = next ? markKind(`${next.line} `) : "none";
    const markedTitle = next !== undefined && marked && nextKind !== markKind(spaced) && looksLikeTitle(words);
    const parent =
      next !== undefined && next.indent > items[i].indent && nextKind !== "none" && words.length <= 80 && !/[.,;!?]$/.test(words);

    // The longer titles of a document: a numbered title with its paragraph under it ("2. Advance Payment & Payment delay
    // clause", then its sentences), and a title that leads a list ("Scope of work for the Client", then "1. Feed water
    // supply ..."; or any title just before a list that starts again at 1). A short numbered point in the middle of a
    // marked list is not one of them.
    const long = looksLikeLongTitle(words);
    const paragraphTitle =
      next !== undefined && marked && nextKind === "none" && long && next.line.length >= words.length + 15 && /[.!?)]$/.test(next.line);
    const previousMarked = i > 0 && PASTED_MARK.test(`${items[i - 1].line} `);
    const listTitle = next !== undefined && !marked && long && nextKind !== "none" && (markNumber(next.line) === 1 || !previousMarked);

    if (colon || inBold || title || markedTitle || paragraphTitle || listTitle || parent || isShouted(words)) {
      rows.push({ heading: true, text: words.replace(/\s*:$/, "").trim() });
    } else {
      rows.push({ heading: false, text: words });
    }
  });

  const headings = rows.filter((row) => row.heading).length;
  return { rows, headings, points: rows.length - headings };
}

/* ---------------------------------------------------------------------------------------------------------------
 * The points a machine brings to a quotation
 * ------------------------------------------------------------------------------------------------------------- */

/**
 * Adds the points a machine brings to a quotation to the end of the list. They go under a heading with the machine's name
 * unless they start with a heading of their own, and a machine whose points are already in the list (it was put on the
 * quotation twice) adds nothing. Whoever makes the quotation can change or remove them like any other point.
 */
export function addProductPoints(rows: readonly PointRow[], product: { name: string; points?: readonly PointRow[] }): PointRow[] {
  const block = (product.points ?? []).filter((row) => row.text.trim() !== "");
  if (block.length === 0) return [...rows];

  const same = (a: PointRow, b: PointRow) => a.heading === b.heading && a.text.trim() === b.text.trim();
  for (let start = 0; start + block.length <= rows.length; start++) {
    if (block.every((row, i) => same(row, rows[start + i]))) return [...rows];
  }
  return [...rows, ...(block[0].heading ? block : [{ heading: true, text: product.name }, ...block])];
}
