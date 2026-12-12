/**
 * Which machines' specification sheets print with a quotation. A quotation line remembers the catalog product it was made
 * from (QuotationItem.productId); the sheets of those products follow the quotation. Kept free of the database so that it can
 * be tested.
 */
import { specificationRows } from "@/lib/product-spec";

/** The products whose sheets print: each machine once, in the order its first line comes, leaving out lines typed by hand. */
export function machineSheetProductIds(lines: readonly { productId?: string | null }[]): string[] {
  const seen = new Set<string>();
  for (const line of lines) {
    const id = line.productId?.trim();
    if (id) seen.add(id);
  }
  return [...seen];
}

/** What the quotation page tells about one machine on the quotation: whether its sheet will print, and which file it is. */
export type MachineSheetStatus = {
  productId: string;
  name: string;
  modelCode: string;
  /** A spare part or accessory: a missing sheet is no problem for it, where a heat pump without one is worth a warning. */
  isSparePart: boolean;
  /** The file name of the machine's sheet, or null when it has none yet. */
  fileName: string | null;
  /**
   * Whether the machine keeps its full specification (every row of its technical sheet). Its rows come under its line on a
   * quotation, so a machine without a sheet file is still fully described.
   */
  hasSpecification: boolean;
};

/**
 * The machines on a quotation in line order, each with its sheet or without. `sheets` maps a product id to its file name;
 * a product that is not in `products` any more (it was removed from the catalog) is left out.
 */
export function machineSheetStatuses(
  productIds: readonly string[],
  products: readonly { id: string; name: string; modelCode: string; isSparePart?: boolean; specification?: string | null }[],
  sheets: ReadonlyMap<string, string>,
): MachineSheetStatus[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  return productIds.flatMap((id) => {
    const p = byId.get(id);
    return p
      ? [
          {
            productId: id,
            name: p.name,
            modelCode: p.modelCode,
            isSparePart: p.isSparePart ?? false,
            fileName: sheets.get(id) ?? null,
            hasSpecification: !(p.isSparePart ?? false) && specificationRows(p.specification).length > 0,
          },
        ]
      : [];
  });
}
