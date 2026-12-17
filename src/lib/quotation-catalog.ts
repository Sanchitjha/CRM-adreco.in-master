import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { canSeePricing } from "@/lib/rbac";
import { buildSpecification, machineLineText, specificationRows } from "@/lib/product-spec";
import { pointRows } from "@/lib/quotation-points";
import type { CatalogProduct } from "@/lib/quotation-lines";

/**
 * The active catalog products a quotation can be built from. Prices are commercial, so only the roles that may see
 * them get the list. Decimals become plain numbers because the result goes to a client component. A machine comes with
 * the line it makes on a quotation (its own wording, or the standard one worked out from its capacity), with the points
 * kept on the product, which are added to the quotation's own points, and with whether it has a specification sheet.
 * A machine that has a sheet (a PDF an administrator attached to it) does not repeat its details under the line, because the
 * sheet prints with the quotation and carries them; one without a sheet brings its full specification (every row of its
 * technical sheet, kept on the product), or, when it has none, the specification worked out from its kW and the other details.
 */
export async function loadCatalogProducts(role: Role): Promise<CatalogProduct[]> {
  if (!canSeePricing(role)) return [];
  const rows = await prisma.product.findMany({
    where: { active: true },
    orderBy: [{ isSparePart: "asc" }, { series: "asc" }, { heatingCapacityKw: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      modelCode: true,
      category: true,
      series: true,
      isSparePart: true,
      customerPrice: true,
      heatingCapacityKw: true,
      inputPowerKw: true,
      cop: true,
      refrigerant: true,
      compressor: true,
      heatExchanger: true,
      operatingRange: true,
      warrantyMonths: true,
      quotationPoints: true,
      quotationLine: true,
      specification: true,
    },
  });
  const withSheet = new Set(
    (
      await prisma.attachment.findMany({
        where: { entityType: "PRODUCT_SHEET", entityId: { in: rows.map((p) => p.id) } },
        select: { entityId: true },
      })
    ).map((a) => a.entityId),
  );
  return rows.map((p) => {
    const hasSheet = withSheet.has(p.id);
    return {
      id: p.id,
      name: p.name,
      modelCode: p.modelCode,
      category: p.category,
      series: p.series,
      isSparePart: p.isSparePart,
      customerPrice: p.customerPrice === null ? null : Number(p.customerPrice),
      heatingCapacityKw: p.heatingCapacityKw === null ? null : Number(p.heatingCapacityKw),
      line: machineLineText(p) ?? "",
      hasSheet,
      hasFullSpecification: !p.isSparePart && specificationRows(p.specification).length > 0,
      specification: p.isSparePart || hasSheet ? "" : buildSpecification(p, { warranty: false }),
      points: pointRows(p.quotationPoints),
    };
  });
}
