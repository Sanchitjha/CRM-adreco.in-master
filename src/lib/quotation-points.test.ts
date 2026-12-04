import { describe, expect, it } from "vitest";
import {
  MAX_HEADINGS,
  MAX_POINTS,
  MAX_POINT_LENGTH,
  pointCounts,
  pointNumbers,
  pointRows,
  pointSections,
  pointsProblem,
  pointsText,
  rowNames,
  type PointRow,
} from "./quotation-points";

const point = (text: string): PointRow => ({ heading: false, text });
const heading = (text: string): PointRow => ({ heading: true, text });

describe("pointRows", () => {
  it("makes one point of each line and drops the blank ones", () => {
    expect(pointRows("Prices are ex-works.\n\n  Delivery in 4 weeks.  \r\nWarranty 24 months.\n")).toEqual([
      point("Prices are ex-works."),
      point("Delivery in 4 weeks."),
      point("Warranty 24 months."),
    ]);
  });

  it("takes numbers and bullets off the front, because the printed list numbers the points itself", () => {
    expect(pointRows("1. Prices are ex-works\n2) Payment 50% advance\n- Delivery in 4 weeks\n• Warranty 24 months\n* GST extra")).toEqual([
      point("Prices are ex-works"),
      point("Payment 50% advance"),
      point("Delivery in 4 weeks"),
      point("Warranty 24 months"),
      point("GST extra"),
    ]);
  });

  it("leaves a number that is part of the sentence alone", () => {
    expect(pointRows("10 days notice is needed\n2.5 kW is the minimum\n-5% discount is not offered\n30) Warranty")).toEqual([
      point("10 days notice is needed"),
      point("2.5 kW is the minimum"),
      point("-5% discount is not offered"),
      point("Warranty"),
    ]);
  });

  it("returns nothing for nothing", () => {
    expect(pointRows("")).toEqual([]);
    expect(pointRows("  \n \n")).toEqual([]);
    expect(pointRows(null)).toEqual([]);
    expect(pointRows(undefined)).toEqual([]);
  });

  it("reads a quotation's old free text as points, one per line", () => {
    expect(pointRows("50% advance, balance before dispatch.")).toEqual([point("50% advance, balance before dispatch.")]);
  });

  describe("headings", () => {
    it("reads a line that starts with # and a space as a heading, not a point", () => {
      expect(pointRows("# Payment\n50% advance\n40% before dispatch\n# Delivery\n4 to 6 weeks")).toEqual([
        heading("Payment"),
        point("50% advance"),
        point("40% before dispatch"),
        heading("Delivery"),
        point("4 to 6 weeks"),
      ]);
    });

    it("accepts more than one # and spaces in front, as pasted from elsewhere", () => {
      expect(pointRows("## Payment\n   # Delivery  ")).toEqual([heading("Payment"), heading("Delivery")]);
    });

    it("keeps a heading's own number or words as they are", () => {
      expect(pointRows("# 1. Payment terms\n# - Notes")).toEqual([heading("1. Payment terms"), heading("- Notes")]);
    });

    it("drops a heading with no words", () => {
      expect(pointRows("#\n# \n##   \nA point")).toEqual([point("A point")]);
    });

    it("leaves a # that is part of a point alone", () => {
      expect(pointRows("#1 priority is the compressor\nOrder #45 is excluded\nC# is not a heading")).toEqual([
        point("#1 priority is the compressor"),
        point("Order #45 is excluded"),
        point("C# is not a heading"),
      ]);
    });
  });
});

describe("pointsText", () => {
  it("puts one row on each line and drops the empty ones", () => {
    expect(pointsText([point("First"), point("  "), point("Second  "), point("")])).toBe("First\nSecond");
  });

  it("keeps a point on one line even when it was typed over two", () => {
    expect(pointsText([point("Delivery in\n4 weeks"), point("Warranty\r\n  24 months")])).toBe("Delivery in 4 weeks\nWarranty 24 months");
  });

  it("writes a heading with its # and drops one with no words", () => {
    expect(pointsText([heading("Payment"), point("50% advance"), heading("  "), heading(" Delivery "), point("4 weeks")])).toBe(
      "# Payment\n50% advance\n# Delivery\n4 weeks",
    );
  });

  it("leaves the # off a point that starts with one, so it does not read back as a heading", () => {
    expect(pointsText([point("# Note that GST is extra")])).toBe("Note that GST is extra");
    expect(pointRows(pointsText([point("# Note that GST is extra")]))).toEqual([point("Note that GST is extra")]);
    expect(pointsText([point("#1 priority")])).toBe("#1 priority");
  });

  it("is the inverse of pointRows for a clean list", () => {
    const rows = [point("Prices are ex-works"), heading("Payment"), point("50% advance"), point("Balance before dispatch"), heading("# odd")];
    expect(pointRows(pointsText(rows))).toEqual(rows);
    expect(pointsText([])).toBe("");
  });
});

describe("pointNumbers", () => {
  it("numbers the points and gives a heading no number", () => {
    expect(pointNumbers([point("a"), point("b"), point("c")])).toEqual([1, 2, 3]);
    expect(pointNumbers([])).toEqual([]);
  });

  it("starts again from 1 under each heading, as the client asked", () => {
    const rows = [heading("Terms and Conditions"), heading("Payment"), point("50% advance"), point("40% before dispatch"), point("10% after commissioning"), heading("Delivery"), point("4 to 6 weeks")];
    expect(pointNumbers(rows)).toEqual([null, null, 1, 2, 3, null, 1]);
  });

  it("numbers the points before the first heading from 1 too", () => {
    expect(pointNumbers([point("a"), point("b"), heading("H"), point("c")])).toEqual([1, 2, null, 1]);
  });

  it("counts an empty point being typed, so its number shows at once", () => {
    expect(pointNumbers([heading("H"), point("a"), point("")])).toEqual([null, 1, 2]);
  });
});

describe("rowNames", () => {
  it("calls a point by its number and, under a heading, by that heading too", () => {
    const names = rowNames([point("a"), heading("Payment"), point("b"), point("c"), heading(""), point("d")]);
    expect(names.map((n) => n.box)).toEqual(["Point 1", "Heading 1", "Point 1 under Payment", "Point 2 under Payment", "Heading 2", "Point 1 under heading 2"]);
    expect(names[0].remove).toBe("Remove point 1");
    expect(names[2].remove).toBe("Remove point 1 under Payment");
    expect(names[2].toggle).toBe("Make point 1 under Payment a heading");
    expect(names[1].remove).toBe("Remove heading 1");
    expect(names[1].toggle).toBe("Make heading 1 a point");
    expect(names.map((n) => n.underHeading)).toEqual([false, false, true, true, false, true]);
  });

  it("gives no two rows the same name", () => {
    const names = rowNames([heading("Payment"), point("a"), point("b"), heading("Delivery"), point("c"), point("d")]).map((n) => n.box);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("pointSections", () => {
  it("groups the points under their headings", () => {
    expect(pointSections([heading("Payment"), point("a"), point("b"), heading("Delivery"), point("c")])).toEqual([
      { heading: "Payment", points: ["a", "b"] },
      { heading: "Delivery", points: ["c"] },
    ]);
  });

  it("puts the points that come before any heading in a section of their own", () => {
    expect(pointSections([point("x"), point("y"), heading("Payment"), point("a")])).toEqual([
      { heading: null, points: ["x", "y"] },
      { heading: "Payment", points: ["a"] },
    ]);
  });

  it("keeps a heading that has no points, and a list with no headings at all", () => {
    expect(pointSections([heading("Terms and Conditions"), heading("Payment"), point("a")])).toEqual([
      { heading: "Terms and Conditions", points: [] },
      { heading: "Payment", points: ["a"] },
    ]);
    expect(pointSections([point("a"), point("b")])).toEqual([{ heading: null, points: ["a", "b"] }]);
    expect(pointSections([])).toEqual([]);
  });
});

describe("pointCounts", () => {
  it("counts points and headings apart, leaving out the empty rows", () => {
    expect(pointCounts([heading("Payment"), point("a"), point(""), heading(""), point("b")])).toEqual({ points: 2, headings: 1 });
    expect(pointCounts([])).toEqual({ points: 0, headings: 0 });
  });
});

describe("pointsProblem", () => {
  it("accepts a reasonable list", () => {
    expect(pointsProblem([point("One"), point("Two"), point("")])).toBeNull();
    expect(pointsProblem([heading("Payment"), point("One")])).toBeNull();
    expect(pointsProblem([])).toBeNull();
  });

  it("refuses too many points and a point that is too long", () => {
    expect(pointsProblem(Array.from({ length: MAX_POINTS + 1 }, (_, i) => point(`Point ${i}`)))).toMatch(/at most 40 points/);
    expect(pointsProblem(Array.from({ length: MAX_POINTS }, (_, i) => point(`Point ${i}`)))).toBeNull();
    expect(pointsProblem([point("x".repeat(MAX_POINT_LENGTH + 1))])).toMatch(/under 500/);
    expect(pointsProblem([point("x".repeat(MAX_POINT_LENGTH))])).toBeNull();
  });

  it("does not count headings as points, but limits them too", () => {
    const full = Array.from({ length: MAX_POINTS }, (_, i) => point(`Point ${i}`));
    expect(pointsProblem([heading("Payment"), ...full])).toBeNull();
    expect(pointsProblem(Array.from({ length: MAX_HEADINGS }, (_, i) => heading(`Heading ${i}`)))).toBeNull();
    expect(pointsProblem(Array.from({ length: MAX_HEADINGS + 1 }, (_, i) => heading(`Heading ${i}`)))).toMatch(/at most 20 headings/);
    expect(pointsProblem([heading("x".repeat(MAX_POINT_LENGTH + 1))])).toMatch(/under 500/);
  });
});
