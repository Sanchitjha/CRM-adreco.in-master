-- AlterTable
-- The company's standard quotation points (terms and conditions, one to a line), which every new quotation starts with.
ALTER TABLE "CompanyProfile" ADD COLUMN     "standardPoints" TEXT;

-- AlterTable
-- The technical details printed under a quotation line, filled in from the product when a machine is picked from the catalog.
ALTER TABLE "QuotationItem" ADD COLUMN     "specification" TEXT;
