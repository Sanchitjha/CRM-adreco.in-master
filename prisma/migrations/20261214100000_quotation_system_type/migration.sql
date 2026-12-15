-- The two kinds of quotation the company makes: a water heating system or a space heating system. Every quotation made before this
-- is a water heating one (its default), so nothing changes for them.
-- CreateEnum
CREATE TYPE "QuotationSystem" AS ENUM ('WATER_HEATING', 'SPACE_HEATING');

-- AlterTable
ALTER TABLE "Quotation" ADD COLUMN     "systemType" "QuotationSystem" NOT NULL DEFAULT 'WATER_HEATING';
