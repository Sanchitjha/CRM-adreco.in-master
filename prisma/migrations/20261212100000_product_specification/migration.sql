-- The full technical specification of a machine: every row of its technical sheet, one "Label: value" to a line. A quotation
-- brings all of these lines under the machine's line when the machine is put on it. No data changes here; the built-in
-- machines are added by the next migration.
ALTER TABLE "Product" ADD COLUMN "specification" TEXT;
