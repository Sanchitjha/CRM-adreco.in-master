"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/activity-log";
import { requireUser } from "@/lib/action-auth";
import { canManage } from "@/lib/rbac";
import { DEFAULT_WARRANTY_MONTHS } from "@/lib/lifecycle";
import { specificationRows } from "@/lib/product-spec";
import { firstIssueMessage } from "@/lib/validation/common";

export type SheetProductResult = { ok: true; productId: string; name: string } | { ok: false; error: string };

const text = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters.`).nullable();
const figure = z.number().positive("A figure must be more than zero.").max(100000).nullable();

/** One machine made from a specification sheet, as the review page sends it (see lib/spec-sheet-import.ts, ProductInput). */
const sheetProductSchema = z.object({
  name: z.string().trim().min(1, "Give the machine a name.").max(200, "The name can have at most 200 characters."),
  modelCode: z.string().trim().min(1, "Give the machine a model code.").max(100, "The model code can have at most 100 characters."),
  category: text(100),
  heatingCapacityKw: figure,
  inputPowerKw: figure,
  cop: z.number().positive("The COP must be more than zero.").max(50).nullable(),
  refrigerant: text(100),
  compressor: text(200),
  heatExchanger: text(200),
  operatingRange: text(100),
  description: text(4000),
  specification: text(8000),
  customerPrice: z.number().min(0, "The price cannot be negative.").max(1_000_000_000).nullable(),
});

const blank = (value: string | null) => (value === null || value.trim() === "" ? null : value.trim());

/**
 * Makes one machine from a specification sheet's details (an administrator looked them over first). A new machine starts
 * with the company's standard warranty and nothing in stock, like any product made on the new product page; the sheet
 * itself is uploaded afterwards by the browser, against the machine this returns. Nothing is overwritten: a model code
 * that is already taken is refused.
 */
export async function createProductFromSheet(input: unknown): Promise<SheetProductResult> {
  const user = await requireUser();
  if (!canManage(user.role, "products")) {
    return { ok: false, error: "You do not have permission to change the product catalog." };
  }
  const parsed = sheetProductSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssueMessage(parsed.error.issues) };
  const d = parsed.data;

  try {
    const product = await prisma.product.create({
      data: {
        name: d.name,
        modelCode: d.modelCode,
        category: blank(d.category),
        isSparePart: false,
        heatingCapacityKw: d.heatingCapacityKw,
        inputPowerKw: d.inputPowerKw,
        cop: d.cop,
        refrigerant: blank(d.refrigerant),
        compressor: blank(d.compressor),
        heatExchanger: blank(d.heatExchanger),
        operatingRange: blank(d.operatingRange),
        description: blank(d.description),
        specification: specificationRows(d.specification).join("\n") || null,
        warrantyMonths: DEFAULT_WARRANTY_MONTHS,
        stockQty: 0,
        customerPrice: d.customerPrice,
      },
    });
    await logActivity({
      userId: user.id,
      action: "PRODUCT_CREATED",
      entityType: "Product",
      entityId: product.id,
      details: { name: d.name, modelCode: d.modelCode, from: "specification sheet" },
    });
    revalidatePath("/products");
    return { ok: true, productId: product.id, name: product.name };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { ok: false, error: `A product with model code “${d.modelCode}” already exists.` };
    }
    throw err;
  }
}
