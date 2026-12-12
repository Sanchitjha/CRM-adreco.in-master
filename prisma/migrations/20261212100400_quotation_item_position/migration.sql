-- A quotation's lines are shown and printed in the order they were made. Until now that order was only the order in which the
-- database happened to give the rows back, which is the order they were made while the table is small and quiet, but changes
-- once rows have been deleted (a quotation that is edited has all its lines deleted and made again) and the space has been used
-- again. A line with a long specification, as a machine's now has, is a big row, and big rows make that likely. Each line now
-- has its place on the quotation.
ALTER TABLE "QuotationItem" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;

-- The lines already there keep the order they were made in: their ids are made in sequence, a quotation's lines together.
UPDATE "QuotationItem" AS q
SET "position" = o."rank"
FROM (
  SELECT "id", (row_number() OVER (PARTITION BY "quotationId" ORDER BY "id") - 1) AS "rank"
  FROM "QuotationItem"
) AS o
WHERE o."id" = q."id";
