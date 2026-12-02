import { describe, expect, it } from "vitest";
import { leadPrice, pickQuotation, priceLabel, type PricedQuotation } from "./lead-price";

let counter = 0;
/** A quotation made on day `day` of November 2026 (a later day is a newer quotation). */
function quote(total: number | string, status: PricedQuotation["status"] = "SENT", day = ++counter): PricedQuotation {
  return { id: `q${day}-${total}`, quoteNumber: `Q-2026-${String(day).padStart(4, "0")}`, status, grandTotal: total, createdAt: new Date(2026, 10, day) };
}

describe("leadPrice", () => {
  it("uses the estimated budget while there is no quotation", () => {
    expect(leadPrice(1_500_000, [])).toEqual({ amount: 1_500_000, basis: "estimate", quote: null });
  });

  it("has no price when there is neither a quotation nor a budget", () => {
    expect(leadPrice(null, [])).toEqual({ amount: null, basis: null, quote: null });
    expect(leadPrice(undefined, [])).toEqual({ amount: null, basis: null, quote: null });
    expect(leadPrice(0, [])).toEqual({ amount: null, basis: null, quote: null });
  });

  it("reads a Decimal-like budget, which is how the database hands it over", () => {
    const decimal = { valueOf: () => "1250000.50", toString: () => "1250000.50" };
    expect(leadPrice(decimal, []).amount).toBe(1_250_000.5);
  });

  it("uses the exact price of the quotation instead of the estimate", () => {
    const q = quote("1781800.00");
    const price = leadPrice(1_500_000, [q]);
    expect(price.basis).toBe("quoted");
    expect(price.amount).toBe(1_781_800);
    expect(price.quote).toBe(q);
  });

  it("uses the quotation even when the lead has no budget at all", () => {
    expect(leadPrice(null, [quote(98_000)]).amount).toBe(98_000);
  });

  it("falls back to the estimate when the only quotation is an empty draft", () => {
    expect(leadPrice(450_000, [quote(0, "DRAFT")])).toMatchObject({ amount: 450_000, basis: "estimate" });
    expect(leadPrice(450_000, [quote("0.00", "DRAFT")])).toMatchObject({ amount: 450_000, basis: "estimate" });
  });
});

describe("pickQuotation", () => {
  it("takes the newest quotation, so a revision replaces the one before it", () => {
    const older = quote(900_000, "SENT", 3);
    const newer = quote(850_000, "DRAFT", 9);
    expect(pickQuotation([older, newer])).toBe(newer);
    expect(pickQuotation([newer, older])).toBe(newer);
  });

  it("prefers an accepted quotation to a newer draft", () => {
    const accepted = quote(900_000, "ACCEPTED", 3);
    const draft = quote(1_100_000, "DRAFT", 9);
    expect(pickQuotation([draft, accepted])).toBe(accepted);
  });

  it("skips a rejected quotation when another one is still alive", () => {
    const sent = quote(900_000, "SENT", 3);
    const rejected = quote(700_000, "REJECTED", 9);
    expect(pickQuotation([rejected, sent])).toBe(sent);
  });

  it("keeps the newest rejected quotation when every quotation was rejected", () => {
    const first = quote(900_000, "REJECTED", 3);
    const second = quote(800_000, "REJECTED", 9);
    expect(pickQuotation([first, second])).toBe(second);
  });

  it("ignores an empty draft in favour of an older real quotation", () => {
    const real = quote(900_000, "SENT", 3);
    const empty = quote(0, "DRAFT", 9);
    expect(pickQuotation([empty, real])).toBe(real);
  });

  it("returns null for no quotations and leaves the list as it was", () => {
    expect(pickQuotation([])).toBeNull();
    const list = [quote(1, "SENT", 5), quote(2, "SENT", 7)];
    const before = list.map((q) => q.id);
    pickQuotation(list);
    expect(list.map((q) => q.id)).toEqual(before);
  });
});

describe("priceLabel", () => {
  it("names the figure by where it comes from", () => {
    expect(priceLabel("quoted")).toBe("Quoted price");
    expect(priceLabel("estimate")).toBe("Estimated budget");
    expect(priceLabel(null)).toBe("Price");
  });
});
