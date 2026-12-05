import { pasteKey } from "@/lib/quotation-points";

/**
 * The lines of a pasted document that are written in bold, found in the HTML that Word, Google Docs and web pages put on
 * the clipboard next to the plain text. Headings are usually bold, so they tell the headings from the points. Each line is
 * given as pasteKey writes it, so that it can be matched with the same line of the plain text. Runs in the browser; with
 * no HTML, or outside a browser, there are none.
 */
export function boldLinesFromHtml(html: string): Set<string> {
  const found = new Set<string>();
  if (!html || typeof DOMParser === "undefined") return found;

  const doc = new DOMParser().parseFromString(html, "text/html");
  const BLOCKS = new Set([
    "ADDRESS", "ARTICLE", "ASIDE", "BLOCKQUOTE", "BODY", "DD", "DIV", "DL", "DT", "FIELDSET", "FIGURE", "FOOTER", "FORM",
    "H1", "H2", "H3", "H4", "H5", "H6", "HEADER", "HR", "LI", "MAIN", "NAV", "OL", "P", "PRE", "SECTION", "TABLE", "TBODY",
    "TD", "TFOOT", "TH", "THEAD", "TR", "UL",
  ]);

  let text = "";
  let boldLetters = 0;
  let plainLetters = 0;
  /** A line is finished at a block boundary or a line break; it is bold when it has text and all of that text is bold. */
  const endLine = () => {
    const line = text.replace(/\s+/g, " ").trim();
    if (line !== "" && boldLetters > 0 && plainLetters === 0) found.add(pasteKey(line));
    text = "";
    boldLetters = 0;
    plainLetters = 0;
  };

  /** Whether an element's text is bold: its own font weight when it has one, else its tag, else what it sits in. */
  const isBold = (el: Element, inherited: boolean): boolean => {
    const weight = (el as HTMLElement).style?.fontWeight ?? "";
    if (weight !== "") {
      if (weight === "bold" || weight === "bolder") return true;
      const n = Number(weight);
      return Number.isFinite(n) && n >= 600;
    }
    return /^(B|STRONG|TH|H[1-6])$/.test(el.tagName) ? true : inherited;
  };

  const walk = (node: Node, inherited: boolean) => {
    if (node.nodeType === 3) {
      const words = node.textContent ?? "";
      const letters = words.replace(/\s+/g, "").length;
      if (letters > 0) {
        if (inherited) boldLetters += letters;
        else plainLetters += letters;
      }
      text += words;
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as Element;
    const tag = el.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "HEAD" || tag === "TITLE" || tag === "META") return;
    // Word puts a list's number or bullet in a span of its own that is not part of the words.
    if (/mso-list\s*:\s*ignore/i.test(el.getAttribute("style") ?? "")) return;
    if (tag === "BR") {
      endLine();
      return;
    }
    const block = BLOCKS.has(tag);
    if (block) endLine();
    const bold = isBold(el, inherited);
    for (const child of Array.from(el.childNodes)) walk(child, bold);
    if (block) endLine();
  };

  walk(doc.body, false);
  endLine();
  return found;
}
