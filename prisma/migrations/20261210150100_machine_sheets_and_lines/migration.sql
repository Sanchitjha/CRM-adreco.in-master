-- AlterTable
-- The line a machine makes on a quotation, in the company's own words. Empty means the standard wording worked out from
-- the machine's capacity, input power and operating range.
ALTER TABLE "Product" ADD COLUMN     "quotationLine" TEXT;

-- AlterTable
-- The catalog machine or part a quotation line was made from, so that the machine's specification sheet is printed with the
-- quotation. Existing lines have none and print as they did.
ALTER TABLE "QuotationItem" ADD COLUMN     "productId" TEXT;

-- CreateIndex
CREATE INDEX "QuotationItem_productId_idx" ON "QuotationItem"("productId");

-- AddForeignKey
ALTER TABLE "QuotationItem" ADD CONSTRAINT "QuotationItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
