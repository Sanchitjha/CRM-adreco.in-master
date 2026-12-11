import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MAX_HEADINGS, MAX_POINT_LENGTH, MAX_POINTS, pointCounts, pointRows, pointsProblem } from "@/lib/quotation-points";

/**
 * The migration that gives the company its own terms and conditions as the standard points of a quotation
 * (prisma/migrations/20261211090100_seed_standard_points). It is plain SQL that cannot be run by a unit test, so these
 * checks read the file: the text it saves must be a list the CRM accepts, and the statement must only ever fill an empty
 * list, never replace points somebody saved.
 */
const sql = fs.readFileSync(path.join(process.cwd(), "prisma/migrations/20261211090100_seed_standard_points/migration.sql"), "utf8");
const quoted = /\$adreco_terms\$([\s\S]*?)\$adreco_terms\$/.exec(sql);

describe("the migration that seeds the company's terms", () => {
  it("saves one block of text between its own quote marks", () => {
    expect(quoted).not.toBeNull();
    expect(sql.match(/\$adreco_terms\$/g)).toHaveLength(2);
  });

  it("only fills the standard points when there are none, and leaves the company profile's other columns alone", () => {
    expect(sql).toMatch(/ON CONFLICT \("id"\) DO UPDATE/);
    expect(sql).toMatch(/SET "standardPoints" = EXCLUDED\."standardPoints", "updatedAt" = EXCLUDED\."updatedAt"/);
    // "Nothing" is a list never saved, an empty one, or one of blanks and line breaks only.
    expect(sql).toMatch(/WHERE "CompanyProfile"\."standardPoints" IS NULL OR "CompanyProfile"\."standardPoints" ~ '\^\\s\*\$';/);
    expect(sql).not.toMatch(/\bDELETE\b|\bDROP\b|\bTRUNCATE\b/i);
  });

  it("makes the company profile row, when there is none, the way the CRM makes it on its first save", () => {
    expect(sql).toMatch(/VALUES \(\s*'singleton',\s*'Adreco Engineering Pvt Ltd'/);
  });

  describe("the text it saves", () => {
    const rows = pointRows(quoted?.[1] ?? "");

    it("is a list the CRM accepts for the standard points", () => {
      expect(pointsProblem(rows)).toBeNull();
      const { points, headings } = pointCounts(rows);
      expect(points).toBeGreaterThan(0);
      expect(points).toBeLessThanOrEqual(MAX_POINTS);
      expect(headings).toBeLessThanOrEqual(MAX_HEADINGS);
      expect(rows.every((r) => r.text.length <= MAX_POINT_LENGTH)).toBe(true);
    });

    it("starts with the Note, and has the payment terms and the warranty terms", () => {
      expect(rows[0]).toEqual({ heading: true, text: "Note" });
      const text = rows.map((r) => r.text).join("\n");
      expect(text).toMatch(/Payment Terms/i);
      expect(text).toMatch(/Two-year warranty/i);
    });

    it("has no heading in the middle of a sentence and no empty row", () => {
      expect(rows.every((r) => r.text.trim() !== "")).toBe(true);
      expect(rows.filter((r) => r.heading).every((r) => r.text.length < 120)).toBe(true);
    });
  });
});
