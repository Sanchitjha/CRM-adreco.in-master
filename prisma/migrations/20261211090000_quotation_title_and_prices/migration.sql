-- A quotation can carry a title line ("Commercial Offer – 47 kW & 37 kW Heat Pump – (Water Heating System)") and can be
-- printed without prices (the items only). A new product starts with the company's standard warranty of two years.
-- Nothing already saved changes: existing quotations keep showing prices and have no title, existing products keep their
-- own warranty period.

-- AlterTable
ALTER TABLE "Product" ALTER COLUMN "warrantyMonths" SET DEFAULT 24;

-- AlterTable
ALTER TABLE "Quotation" ADD COLUMN     "showPrices" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "title" TEXT;
