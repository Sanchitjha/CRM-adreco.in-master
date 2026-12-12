import { prisma } from "@/lib/db";
import { sheetKindOf } from "@/lib/attachments";
import { machineSheetStatuses, type MachineSheetStatus } from "@/lib/machine-sheets";
import { getAttachmentUrl } from "@/lib/s3";
import type { PrintSheet } from "@/components/quotations/extra-sheets";

/**
 * The machines on a quotation (`productIds`, see machineSheetProductIds), each with the file name of its specification
 * sheet or without one, for the quotation page. The caller has already checked that the person may open the quotation.
 */
export async function loadMachineSheetStatuses(productIds: readonly string[]): Promise<MachineSheetStatus[]> {
  if (productIds.length === 0) return [];
  const ids = [...productIds];
  const [products, rows] = await Promise.all([
    prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, modelCode: true, isSparePart: true, specification: true } }),
    prisma.attachment.findMany({
      where: { entityType: "PRODUCT_SHEET", entityId: { in: ids } },
      orderBy: { createdAt: "desc" },
      select: { entityId: true, fileName: true },
    }),
  ]);
  // A machine has one sheet; should two rows ever exist, the newest is the one that prints.
  const files = new Map<string, string>();
  for (const row of rows) if (!files.has(row.entityId)) files.set(row.entityId, row.fileName);
  return machineSheetStatuses(ids, products, files);
}

/**
 * The sheets that print after one quotation, as the print page needs them, each with a link that works for the next hour:
 * first the specification sheet of every machine on the quotation (once per machine, in the order the lines come; `productIds`
 * are those machines), then the extra sheets added to the quotation itself, in the order they were added. A sheet whose
 * link cannot be made is left out rather than breaking the whole printout. Empty when file storage is not set up. The
 * caller has already checked that the person may open the quotation.
 */
export async function loadPrintSheets(quotationId: string, productIds: readonly string[] = []): Promise<PrintSheet[]> {
  if (!process.env.S3_BUCKET_NAME) return [];

  const sheets: PrintSheet[] = [];

  if (productIds.length > 0) {
    const [rows, products] = await Promise.all([
      prisma.attachment.findMany({
        where: { entityType: "PRODUCT_SHEET", entityId: { in: [...productIds] } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.product.findMany({ where: { id: { in: [...productIds] } }, select: { id: true, name: true } }),
    ]);
    const names = new Map(products.map((p) => [p.id, p.name]));
    // A machine has one sheet; should two rows ever exist, the newest is the one that prints.
    const newest = new Map<string, (typeof rows)[number]>();
    for (const row of rows) if (!newest.has(row.entityId)) newest.set(row.entityId, row);

    for (const productId of productIds) {
      const row = newest.get(productId);
      const kind = row ? sheetKindOf(row.contentType) : null;
      if (!row || !kind) continue;
      try {
        const url = await getAttachmentUrl(row.s3Key, { fileName: row.fileName, inline: true });
        sheets.push({ id: row.id, name: `${names.get(productId) ?? "Machine"}, specification sheet`, kind, url, group: "machine" });
      } catch {
        // See above: the other sheets still print.
      }
    }
  }

  const extras = await prisma.attachment.findMany({
    where: { entityType: "QUOTATION", entityId: quotationId },
    orderBy: { createdAt: "asc" },
  });
  for (const row of extras) {
    const kind = sheetKindOf(row.contentType);
    if (!kind) continue;
    try {
      const url = await getAttachmentUrl(row.s3Key, { fileName: row.fileName, inline: true });
      sheets.push({ id: row.id, name: row.fileName, kind, url, group: "extra" });
    } catch {
      // See above: the other sheets still print.
    }
  }
  return sheets;
}
