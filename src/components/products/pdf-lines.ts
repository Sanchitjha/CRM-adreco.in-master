import { pageLines, type PageText } from "@/lib/spec-sheet-import";

/** A specification sheet is one page; a PDF with more is read up to this many pages, which is plenty for a sheet and cheap to scan. */
const MAX_PAGES = 2;

/**
 * The text of a PDF as lines, read in the browser, so that a specification sheet can be turned into a machine without
 * the file leaving the computer first (see lib/spec-sheet-import.ts). The PDF reader is large, so it is fetched only when
 * a sheet is actually chosen. Throws when the file is not a readable PDF.
 */
export async function pdfLines(file: File): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();

  const data = new Uint8Array(await file.arrayBuffer());
  const loading = pdfjs.getDocument({ data });
  try {
    const doc = await loading.promise;
    const lines: string[] = [];
    for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const pieces: PageText[] = [];
      for (const item of content.items) {
        if ("str" in item) pieces.push({ x: item.transform[4], y: item.transform[5], text: item.str });
      }
      lines.push(...pageLines(pieces));
    }
    return lines;
  } finally {
    void loading.destroy();
  }
}
