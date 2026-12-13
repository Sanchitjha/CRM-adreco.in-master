import { pageLines, type PageText } from "@/lib/spec-sheet-import";

/** A quotation is a few pages; this many are read, which is far more than its item table needs. */
const MAX_PAGES = 8;

/** Whether a file is a PDF, by what the browser says it is and by its name. */
export function isPdfFile(name: string, contentType?: string | null): boolean {
  return contentType === "application/pdf" || /\.pdf$/i.test(name);
}

/**
 * The text of a PDF, one line to a line of the page, read in the browser. The PDF reader is large, so it is fetched only
 * when a file is actually read. Throws when the data is not a readable PDF. A scanned page has no text and gives "".
 */
export async function pdfText(data: ArrayBuffer): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();

  const loading = pdfjs.getDocument({ data: new Uint8Array(data) });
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
    return lines.join("\n");
  } finally {
    void loading.destroy();
  }
}
