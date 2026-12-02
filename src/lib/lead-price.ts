import type { QuoteStatus } from "@prisma/client";

/** The parts of a quotation needed to price a lead from it. `grandTotal` may be a Prisma Decimal. */
export type PricedQuotation = {
  id: string;
  quoteNumber: string;
  status: QuoteStatus;
  grandTotal: { toString(): string } | number | string;
  createdAt: Date;
};

export type LeadPrice<Q extends PricedQuotation = PricedQuotation> = {
  /** The figure to show, or null when the lead has neither a usable quotation nor an estimate. */
  amount: number | null;
  /** "quoted" is the grand total of a quotation; "estimate" is the budget typed on the lead before any quotation. */
  basis: "quoted" | "estimate" | null;
  /** The quotation the figure comes from, when it is a quoted price. */
  quote: Q | null;
};

const amountOf = (q: PricedQuotation) => Number(q.grandTotal);

const newestFirst = (a: PricedQuotation, b: PricedQuotation) => b.createdAt.getTime() - a.createdAt.getTime();

/**
 * The quotation whose price stands for a lead. An accepted one is the deal, so it wins; otherwise the newest one that
 * was not rejected (a revised quotation replaces the one before it); and when every quotation was rejected, the newest
 * of them, because that is still the price the customer was last quoted. A quotation with no total yet (an empty
 * draft) says nothing about the price and is ignored.
 */
export function pickQuotation<Q extends PricedQuotation>(quotations: readonly Q[]): Q | null {
  const priced = quotations.filter((q) => amountOf(q) > 0).sort(newestFirst);
  return priced.find((q) => q.status === "ACCEPTED") ?? priced.find((q) => q.status !== "REJECTED") ?? priced[0] ?? null;
}

/**
 * The price to show for a lead: the exact figure of its quotation once there is one, and only before that the
 * estimated budget typed when the enquiry came in.
 */
export function leadPrice<Q extends PricedQuotation>(budget: unknown, quotations: readonly Q[]): LeadPrice<Q> {
  const quote = pickQuotation(quotations);
  if (quote) return { amount: amountOf(quote), basis: "quoted", quote };

  const estimate = budget === null || budget === undefined ? Number.NaN : Number(budget);
  if (Number.isFinite(estimate) && estimate > 0) return { amount: estimate, basis: "estimate", quote: null };

  return { amount: null, basis: null, quote: null };
}

/** What to call the figure on screen. */
export function priceLabel(basis: LeadPrice["basis"]): string {
  return basis === "quoted" ? "Quoted price" : basis === "estimate" ? "Estimated budget" : "Price";
}
