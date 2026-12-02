-- AlterTable
-- The exact site address (the address on the lead is the one that came in with the enquiry), and the state and city of the
-- project so that the leads can be filtered by them. All three are optional, so existing leads are untouched.
ALTER TABLE "Lead" ADD COLUMN     "city" TEXT,
ADD COLUMN     "siteAddress" TEXT,
ADD COLUMN     "state" TEXT;

-- CreateIndex
CREATE INDEX "Lead_state_idx" ON "Lead"("state");

-- CreateIndex
CREATE INDEX "Lead_city_idx" ON "Lead"("city");
