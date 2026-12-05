import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { canSeePricing } from "@/lib/rbac";
import { buildSpecification } from "@/lib/product-spec";
import { pointRows } from "@/lib/quotation-points";
import type { CatalogProduct } from "@/lib/quotation-lines";

/**
 * The active catalog products a quotation can be built from. Prices are commercial, so only the roles that may see
 * them get the list. Decimals become plain numbers because the result goes to a client component. A machine comes with
 * its specification (from its capacity in kW and the other details kept on the product), which the quotation line
 * starts with, and with the points kept on the product, which are added to the quotation's own points.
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
    },
  });
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    modelCode: p.modelCode,
    isSparePart: p.isSparePart,
    customerPrice: p.customerPrice === null ? null : Number(p.customerPrice),
    heatingCapacityKw: p.heatingCapacityKw === null ? null : Number(p.heatingCapacityKw),
    specification: p.isSparePart ? "" : buildSpecification(p),
    points: pointRows(p.quotationPoints),
  }));
}
