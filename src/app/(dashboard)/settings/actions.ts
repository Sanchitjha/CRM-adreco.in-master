"use server";

import { revalidatePath } from "next/cache";
import { Prisma, type TicketPriority } from "@prisma/client";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/activity-log";
import { requireUser } from "@/lib/action-auth";
import { canManage } from "@/lib/rbac";
import type { ActionState } from "@/lib/action-state";
import { firstIssueMessage, textOrNull } from "@/lib/validation/common";
import { resolveLogo } from "@/lib/logo";
import { pointCounts, pointRows, pointsProblem, pointsText } from "@/lib/quotation-points";
import { isCapacityGroup, normalizeCapacity } from "@/lib/selection-lists";
import { starterMachinePoints } from "@/lib/starter-points";
import { addOptionSchema, companyProfileSchema, optionIdSchema, slaSchema, standardPointsSchema } from "@/lib/validation/settings";

const DENIED: ActionState = { error: "Only an administrator can change settings." };

export async function updateCompanyProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!canManage(user.role, "settings")) return DENIED;

  const parsed = companyProfileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssueMessage(parsed.error.issues) };
  const d = parsed.data;

  // The logo: a picture chosen in the form, a link, or "remove" (see resolveLogo for the order).
  const chosen = formData.get("logoFile");
  const upload =
    chosen instanceof File && chosen.size > 0
      ? { size: chosen.size, bytes: new Uint8Array(await chosen.arrayBuffer()) }
      : null;
  const existing = await prisma.companyProfile.findUnique({ where: { id: "singleton" }, select: { logoUrl: true } });
  const logo = resolveLogo({
    file: upload,
    link: d.logoUrl,
    remove: formData.get("removeLogo") === "on",
    current: existing?.logoUrl ?? null,
  });
  if ("error" in logo) return { error: logo.error };

  const data = {
    legalName: d.legalName,
    tradeName: textOrNull(d.tradeName),
    gstin: textOrNull(d.gstin),
    pan: textOrNull(d.pan),
    address: textOrNull(d.address),
    city: textOrNull(d.city),
    state: textOrNull(d.state),
    pincode: textOrNull(d.pincode),
    phone: textOrNull(d.phone),
    email: textOrNull(d.email),
    website: textOrNull(d.website),
    logoUrl: logo.value,
    bankDetails: textOrNull(d.bankDetails),
  };

  await prisma.companyProfile.upsert({
    where: { id: "singleton" },
    create: { id: "singleton", ...data },
    update: data,
  });

  await logActivity({ userId: user.id, action: "COMPANY_PROFILE_UPDATED", entityType: "Settings", entityId: "company" });
  revalidatePath("/settings");
  return { message: "Company profile saved." };
}

/**
 * The points every new quotation starts with (its terms and conditions). A quotation copies them when it is made, so
 * changing them here never changes a quotation that already exists.
 */
export async function updateStandardPoints(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!canManage(user.role, "settings")) return DENIED;

  const parsed = standardPointsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssueMessage(parsed.error.issues) };

  const rows = pointRows(parsed.data.standardPoints);
  const problem = pointsProblem(rows);
  if (problem) return { error: problem };
  const standardPoints = pointsText(rows) || null;
  const { points, headings } = pointCounts(rows);

  await prisma.companyProfile.upsert({
    where: { id: "singleton" },
    create: { id: "singleton", legalName: "Adreco Engineering Pvt Ltd", standardPoints },
    update: { standardPoints },
  });

  await logActivity({
    userId: user.id,
    action: "STANDARD_POINTS_UPDATED",
    entityType: "Settings",
    entityId: "standard-points",
    details: { points, headings },
  });
  revalidatePath("/settings");
  revalidatePath("/quotations/new");
  const headingNote = headings > 0 ? ` and ${headings} heading${headings === 1 ? "" : "s"}` : "";
  return {
    message:
      rows.length === 0
        ? "The standard points were cleared. New quotations start without points."
        : `Saved ${points} standard point${points === 1 ? "" : "s"}${headingNote}. New quotations start with them.`,
  };
}

/**
 * Gives every machine that has no points of its own a suggested set (see lib/starter-points), built from the machine's own
 * capacity, input power and COP. Machines that already have points, and spare parts, are left alone. The points are then
 * the machine's own, read and changed on its product page like any others, and a quotation takes them when the machine
 * is put on it.
 */
export async function fillMachinePoints(): Promise<ActionState> {
  const user = await requireUser();
  if (!canManage(user.role, "settings")) return DENIED;

  const machines = await prisma.product.findMany({
    where: { isSparePart: false, OR: [{ quotationPoints: null }, { quotationPoints: "" }] },
    select: { id: true, name: true, heatingCapacityKw: true, inputPowerKw: true, cop: true },
    orderBy: { name: "asc" },
  });
  if (machines.length === 0) return { message: "Every machine already has its own points. Nothing was changed." };

  await prisma.$transaction(
    machines.map((machine) =>
      prisma.product.update({
        where: { id: machine.id },
        data: {
          quotationPoints: pointsText(
            starterMachinePoints({
              name: machine.name,
              heatingCapacityKw: machine.heatingCapacityKw?.toString(),
              inputPowerKw: machine.inputPowerKw?.toString(),
              cop: machine.cop?.toString(),
            }),
          ),
        },
      }),
    ),
  );

  await logActivity({
    userId: user.id,
    action: "MACHINE_POINTS_SUGGESTED",
    entityType: "Settings",
    entityId: "machine-points",
    details: { machines: machines.length },
  });
  revalidatePath("/settings");
  revalidatePath("/products");
  revalidatePath("/quotations/new");
  return {
    message: `Gave suggested points to ${machines.length} machine${machines.length === 1 ? "" : "s"}. Open a machine's page to read or change its points.`,
  };
}

export async function updateSlaPolicies(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!canManage(user.role, "settings")) return DENIED;

  const parsed = slaSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssueMessage(parsed.error.issues) };

  const priorities = Object.keys(parsed.data) as TicketPriority[];
  await prisma.$transaction(
    priorities.map((priority) =>
      prisma.slaPolicy.upsert({
        where: { priority },
        create: { priority, resolutionHours: parsed.data[priority] },
        update: { resolutionHours: parsed.data[priority] },
      }),
    ),
  );

  await logActivity({
    userId: user.id,
    action: "SLA_POLICIES_UPDATED",
    entityType: "Settings",
    entityId: "sla",
    details: parsed.data,
  });
  revalidatePath("/settings");
  return { message: "SLA targets saved. They apply to tickets raised from now on." };
}

export async function addSettingOption(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!canManage(user.role, "settings")) return DENIED;

  const parsed = addOptionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssueMessage(parsed.error.issues) };
  const { group } = parsed.data;
  let value = parsed.data.value;

  if (group === "WARRANTY_PERIOD" && !/^\d{1,3}$/.test(value)) {
    return { error: "Enter the warranty period as a whole number of months, e.g. 18." };
  }
  // A capacity is a number of kW, kept as plain text ("52", "7.5"): "7,5" and "52 kW" are tidied to that.
  if (isCapacityGroup(group)) {
    const capacity = normalizeCapacity(value);
    if (capacity === null) return { error: "Enter the capacity as a number of kW, e.g. 52 or 7.5." };
    value = capacity;
  }

  const last = await prisma.settingOption.aggregate({ where: { group }, _max: { sortOrder: true } });
  try {
    await prisma.settingOption.create({
      data: { group, value, sortOrder: (last._max.sortOrder ?? 0) + 1 },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { error: `“${value}” is already in this list.` };
    }
    throw err;
  }

  await logActivity({
    userId: user.id,
    action: "SETTING_OPTION_ADDED",
    entityType: "Settings",
    entityId: group,
    details: { value },
  });
  revalidatePath("/settings");
  return { message: `Added “${value}”.` };
}

export async function toggleSettingOption(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!canManage(user.role, "settings")) return DENIED;

  const parsed = optionIdSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };

  const option = await prisma.settingOption.findUnique({ where: { id: parsed.data.id } });
  if (!option) return { error: "That option no longer exists." };

  await prisma.settingOption.update({ where: { id: option.id }, data: { active: !option.active } });
  await logActivity({
    userId: user.id,
    action: option.active ? "SETTING_OPTION_HIDDEN" : "SETTING_OPTION_SHOWN",
    entityType: "Settings",
    entityId: option.group,
    details: { value: option.value },
  });
  revalidatePath("/settings");
  return {};
}

export async function deleteSettingOption(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!canManage(user.role, "settings")) return DENIED;

  const parsed = optionIdSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };

  const option = await prisma.settingOption.findUnique({ where: { id: parsed.data.id } });
  if (!option) return { error: "That option no longer exists." };

  // Records keep the text they were saved with, so removing a choice never breaks existing data.
  await prisma.settingOption.delete({ where: { id: option.id } });
  await logActivity({
    userId: user.id,
    action: "SETTING_OPTION_DELETED",
    entityType: "Settings",
    entityId: option.group,
    details: { value: option.value },
  });
  revalidatePath("/settings");
  return {};
}
