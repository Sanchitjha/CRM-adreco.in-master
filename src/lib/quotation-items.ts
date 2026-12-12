import type { Prisma } from "@prisma/client";

/**
 * The order a quotation's lines are read in: the place each was given when the quotation was saved, and the id for lines that
 * share a place (old lines made before places were kept all start at 0 until the migration numbers them). Every page and action
 * that reads the lines of a quotation asks for this order, because a database does not promise to hand rows back in the order
 * they were made.
 */
export const QUOTATION_ITEM_ORDER: Prisma.QuotationItemOrderByWithRelationInput[] = [{ position: "asc" }, { id: "asc" }];
