import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { QUOTATION_ITEM_ORDER } from "@/lib/quotation-items";

const MIGRATION = "20261212100400_quotation_item_position";
const sql = fs.readFileSync(path.join(process.cwd(), "prisma/migrations", MIGRATION, "migration.sql"), "utf8");
const schema = fs.readFileSync(path.join(process.cwd(), "prisma/schema.prisma"), "utf8");
const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

describe("the order a quotation's lines are read in", () => {
  it("is the place each was given, then the id", () => {
    expect(QUOTATION_ITEM_ORDER).toEqual([{ position: "asc" }, { id: "asc" }]);
  });

  it("is asked for by every page and action that reads the lines of a quotation", () => {
    for (const file of [
      "src/app/(dashboard)/quotations/[id]/page.tsx",
      "src/app/(dashboard)/quotations/[id]/edit/page.tsx",
      "src/app/(print)/quotations/[id]/print/page.tsx",
      "src/app/(dashboard)/sales-orders/actions.ts",
      "src/components/leads/lead-email-section.tsx",
    ]) {
      expect(read(file), file).toMatch(/items: \{ orderBy: QUOTATION_ITEM_ORDER \}/);
    }
  });

  it("is given by the two actions that save a quotation: the first line is place 0", () => {
    const actions = read("src/app/(dashboard)/quotations/actions.ts");
    expect(actions.match(/create: items\.map\(\(i, place\) => \(\{\s*position: place,/g)).toHaveLength(2);
  });

  it("is a column of the line with a start at 0", () => {
    expect(schema).toMatch(/model QuotationItem \{[\s\S]*?\n  position\s+Int\s+@default\(0\)[\s\S]*?\n\}/);
  });
});

describe(`the migration ${MIGRATION}`, () => {
  const code = sql.replace(/^--.*$/gm, "");

  it("adds one column, which starts at 0 for a line it does not number", () => {
    expect(code).toMatch(/ALTER TABLE "QuotationItem" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;/);
  });

  it("numbers the lines already there from 0, each quotation on its own, in the order of their ids", () => {
    expect(code).toMatch(/row_number\(\) OVER \(PARTITION BY "quotationId" ORDER BY "id"\) - 1/);
    expect(code).toMatch(/SET "position" = o\."rank"/);
  });

  it("changes nothing else: no delete, no drop, and two statements only", () => {
    expect(code).not.toMatch(/\bDELETE\b|\bDROP\b|\bTRUNCATE\b/i);
    expect(code.match(/;/g)).toHaveLength(2);
  });
});
