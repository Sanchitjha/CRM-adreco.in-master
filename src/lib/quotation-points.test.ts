import { describe, expect, it } from "vitest";
import {
  groupPoints,
  joinPoints,
  MAX_HEADINGS,
  MAX_POINTS,
  MAX_POINT_LENGTH,
  pointNumbers,
  pointsProblem,
  splitPoints,
  startsHeading,
  type PointEntry,
} from "./quotation-points";

const point = (text: string): PointEntry => ({ heading: false, text });
const heading = (text: string): PointEntry => ({ heading: true, text });

describe("splitPoints", () => {
  it("makes one point of each line and drops the blank ones", () => {
    expect(splitPoints("Prices are ex-works.\n\n  Delivery in 4 weeks.  \r\nWarranty 24 months.\n")).toEqual([
      point("Prices are ex-works."),
      point("Delivery in 4 weeks."),
      point("Warranty 24 months."),
    ]);
  });

  it("takes numbers and bullets off the front, because the printed list numbers the points itself", () => {
    expect(splitPoints("1. Prices are ex-works\n2) Payment 50% advance\n- Delivery in 4 weeks\n• Warranty 24 months\n* GST extra")).toEqual([
      point("Prices are ex-works"),
      point("Payment 50% advance"),
      point("Delivery in 4 weeks"),
      point("Warranty 24 months"),
      point("GST extra"),
    ]);
  });

  it("leaves a number that is part of the sentence alone", () => {
    expect(splitPoints("10 days notice is needed\n2.5 kW is the minimum\n-5% discount is not offered\n30) Warranty")).toEqual([
      point("10 days notice is needed"),
      point("2.5 kW is the minimum"),
      point("-5% discount is not offered"),
      point("Warranty"),
    ]);
  });

  it("returns nothing for nothing", () => {
    expect(splitPoints("")).toEqual([]);
    expect(splitPoints("  \n \n")).toEqual([]);
    expect(splitPoints(null)).toEqual([]);
    expect(splitPoints(undefined)).toEqual([]);
  });

  it("reads a quotation's old free text as points, one per line", () => {
    expect(splitPoints("50% advance, balance before dispatch.")).toEqual([point("50% advance, balance before dispatch.")]);
  });

  it("reads a line that starts with # as a heading, not a point", () => {
    expect(splitPoints("# Payment\n50% advance\nBalance before dispatch\n## Delivery\n  #   Warranty  ")).toEqual([
      heading("Payment"),
      point("50% advance"),
      point("Balance before dispatch"),
      heading("Delivery"),
      heading("Warranty"),
    ]);
  });

  it("leaves a # that is part of the sentence alone, and drops a heading mark with no words", () => {
    expect(splitPoints("#1 priority is the water temperature\nTank #2 is optional\n#\n##   \n# ")).toEqual([
      point("#1 priority is the water temperature"),
      point("Tank #2 is optional"),
    ]);
  });
});

describe("joinPoints", () => {
  it("puts one point on each line and drops the empty ones", () => {
    expect(joinPoints([point("First"), point("  "), point("Second  "), point("")])).toBe("First\nSecond");
  });

  it("keeps a point on one line even when it was typed over two", () => {
    expect(joinPoints([point("Delivery in\n4 weeks"), point("Warranty\r\n  24 months")])).toBe("Delivery in 4 weeks\nWarranty 24 months");
  });

  it("writes a heading with # in front of it and drops one with no words", () => {
    expect(joinPoints([heading("Payment"), point("50% advance"), heading("   "), point("Balance")])).toBe("# Payment\n50% advance\nBalance");
  });

  it("is the inverse of splitPoints for a clean list, headings included", () => {
    const points = [point("Prices are ex-works"), heading("Payment"), point("50% advance"), point("Balance before dispatch"), heading("Warranty"), point("24 months")];
    expect(splitPoints(joinPoints(points))).toEqual(points);
    expect(joinPoints([])).toBe("");
  });

  it("does not turn a saved list into something else when it is saved again", () => {
    const saved = "Prices are ex-works\n# Payment\n50% advance\n# Warranty\n24 months";
    expect(joinPoints(splitPoints(saved))).toBe(saved);
  });
});

describe("startsHeading", () => {
  it("needs a space after the #", () => {
    expect(startsHeading("# Payment")).toBe(true);
    expect(startsHeading("#Payment")).toBe(false);
    expect(startsHeading("Payment")).toBe(false);
    expect(startsHeading("Tank # 2")).toBe(false);
  });
});

describe("pointNumbers", () => {
  it("does not number a heading, and starts again at 1 under each one", () => {
    const list = [point("Prices"), point("Validity"), heading("Payment"), point("50% advance"), point("Balance"), point("Retention"), heading("Warranty"), point("24 months")];
    expect(pointNumbers(list)).toEqual([1, 2, null, 1, 2, 3, null, 1]);
  });

  it("counts a list with no heading from 1 as before", () => {
    expect(pointNumbers([point("A"), point("B"), point("C")])).toEqual([1, 2, 3]);
    expect(pointNumbers([])).toEqual([]);
  });
});

describe("groupPoints", () => {
  it("puts each heading above the points that follow it", () => {
    expect(groupPoints("Prices are ex-works\n# Payment\n50% advance\nBalance before dispatch\n# Warranty\n24 months")).toEqual([
      { heading: null, points: ["Prices are ex-works"] },
      { heading: "Payment", points: ["50% advance", "Balance before dispatch"] },
      { heading: "Warranty", points: ["24 months"] },
    ]);
  });

  it("keeps a heading that has no points under it", () => {
    expect(groupPoints("# Payment\n# Warranty\n24 months")).toEqual([
      { heading: "Payment", points: [] },
      { heading: "Warranty", points: ["24 months"] },
    ]);
  });

  it("is one section without a heading when there are none, and nothing for nothing", () => {
    expect(groupPoints("One\nTwo")).toEqual([{ heading: null, points: ["One", "Two"] }]);
    expect(groupPoints("")).toEqual([]);
    expect(groupPoints(null)).toEqual([]);
  });
});

describe("pointsProblem", () => {
  it("accepts a reasonable list", () => {
    expect(pointsProblem([point("One"), point("Two"), point("")])).toBeNull();
    expect(pointsProblem([])).toBeNull();
  });

  it("refuses too many points and a point that is too long", () => {
    expect(pointsProblem(Array.from({ length: MAX_POINTS + 1 }, (_, i) => point(`Point ${i}`)))).toMatch(/at most 40 points/);
    expect(pointsProblem(Array.from({ length: MAX_POINTS }, (_, i) => point(`Point ${i}`)))).toBeNull();
    expect(pointsProblem([point("x".repeat(MAX_POINT_LENGTH + 1))])).toMatch(/under 500/);
    expect(pointsProblem([point("x".repeat(MAX_POINT_LENGTH))])).toBeNull();
  });

  it("does not count a heading as a point, and limits the headings on their own", () => {
    const points = Array.from({ length: MAX_POINTS }, (_, i) => point(`Point ${i}`));
    expect(pointsProblem([heading("Payment"), ...points])).toBeNull();
    expect(pointsProblem(Array.from({ length: MAX_HEADINGS }, (_, i) => heading(`Heading ${i}`)))).toBeNull();
    expect(pointsProblem(Array.from({ length: MAX_HEADINGS + 1 }, (_, i) => heading(`Heading ${i}`)))).toMatch(/at most 20 headings/);
    expect(pointsProblem([heading("x".repeat(MAX_POINT_LENGTH + 1))])).toMatch(/under 500/);
  });
});
