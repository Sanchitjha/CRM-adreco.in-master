import { redirect } from "next/navigation";
import { FileText } from "lucide-react";
import { requireUser } from "@/lib/action-auth";
import { prisma } from "@/lib/db";
import { canManage } from "@/lib/rbac";
import { getOptions } from "@/lib/settings";
import { PageHeader } from "@/components/ui";
import { BackLink } from "@/components/page-kit";
import { SheetImporter } from "@/components/products/sheet-importer";

export default async function ImportSheetsPage() {
  const user = await requireUser();
  if (!canManage(user.role, "products")) redirect("/products");

  const [categories, products] = await Promise.all([
    getOptions("PRODUCT_CATEGORY"),
    prisma.product.findMany({
      where: { isSparePart: false },
      select: { id: true, name: true, modelCode: true, category: true, heatingCapacityKw: true, isSparePart: true },
      orderBy: [{ heatingCapacityKw: "asc" }, { name: "asc" }],
    }),
  ]);

  return (
    <div className="space-y-6">
      <BackLink href="/products" label="Back to products" />
      <PageHeader
        icon={FileText}
        title="Add machines from specification sheets"
        description="For the sheets of other machines (domestic, EVI and so on): read the capacity, input power, COP and every other row from each machine's PDF sheet, and make the machines in one go. The company's nine commercial machines (10.2 to 172 kW) are in the catalog already, with every row of their sheets."
      />
      <SheetImporter
        categories={categories}
        products={products.map((p) => ({ ...p, heatingCapacityKw: p.heatingCapacityKw === null ? null : Number(p.heatingCapacityKw) }))}
        storageReady={Boolean(process.env.S3_BUCKET_NAME)}
      />
    </div>
  );
}
