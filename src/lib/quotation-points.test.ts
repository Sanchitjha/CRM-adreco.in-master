import { describe, expect, it } from "vitest";
import { joinPoints, MAX_POINTS, MAX_POINT_LENGTH, pointsProblem, splitPoints } from "./quotation-points";

describe("splitPoints", () => {
  it("makes one point of each line and drops the blank ones", () => {
    expect(splitPoints("Prices are ex-works.\n\n  Delivery in 4 weeks.  \r\nWarranty 24 months.\n")).toEqual([
      "Prices are ex-works.",
      "Delivery in 4 weeks.",
      "Warranty 24 months.",
    ]);
  });

  it("takes numbers and bullets off the front, because the printed list numbers the points itself", () => {
    expect(splitPoints("1. Prices are ex-works\n2) Payment 50% advance\n- Delivery in 4 weeks\n• Warranty 24 months\n* GST extra")).toEqual([
      "Prices are ex-works",
      "Payment 50% advance",
      "Delivery in 4 weeks",
      "Warranty 24 months",
      "GST extra",
    ]);
  });

  it("leaves a number that is part of the sentence alone", () => {
    expect(splitPoints("10 days notice is needed\n2.5 kW is the minimum\n-5% discount is not offered\n30) Warranty")).toEqual([
      "10 days notice is needed",
      "2.5 kW is the minimum",
      "-5% discount is not offered",
      "Warranty",
    ]);
  });

  it("returns nothing for nothing", () => {
    expect(splitPoints("")).toEqual([]);
    expect(splitPoints("  \n \n")).toEqual([]);
    expect(splitPoints(null)).toEqual([]);
    expect(splitPoints(undefined)).toEqual([]);
  });

  it("reads a quotation's old free text as points, one per line", () => {
    expect(splitPoints("50% advance, balance before dispatch.")).toEqual(["50% advance, balance before dispatch."]);
  });
});

describe("joinPoints", () => {
  it("puts one point on each line and drops the empty ones", () => {
    expect(joinPoints(["First", "  ", "Second  ", ""])).toBe("First\nSecond");
  });

  it("keeps a point on one line even when it was typed over two", () => {
    expect(joinPoints(["Delivery in\n4 weeks", "Warranty\r\n  24 months"])).toBe("Delivery in 4 weeks\nWarranty 24 months");
  });

  it("is the inverse of splitPoints for a clean list", () => {
    const points = ["Prices are ex-works", "Payment 50% advance", "Warranty 24 months"];
    expect(splitPoints(joinPoints(points))).toEqual(points);
    expect(joinPoints([])).toBe("");
  });
});

describe("pointsProblem", () => {
  it("accepts a reasonable list", () => {
    expect(pointsProblem(["One", "Two", ""])).toBeNull();
    expect(pointsProblem([])).toBeNull();
  });

  it("refuses too many points and a point that is too long", () => {
    expect(pointsProblem(Array.from({ length: MAX_POINTS + 1 }, (_, i) => `Point ${i}`))).toMatch(/at most 40/);
    expect(pointsProblem(Array.from({ length: MAX_POINTS }, (_, i) => `Point ${i}`))).toBeNull();
    expect(pointsProblem(["x".repeat(MAX_POINT_LENGTH + 1)])).toMatch(/under 500/);
    expect(pointsProblem(["x".repeat(MAX_POINT_LENGTH)])).toBeNull();
  });
});
