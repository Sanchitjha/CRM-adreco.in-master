import type { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/activity-log";
import { toCsv } from "@/lib/csv";
import { formatDate, toDateInput } from "@/lib/dates";
import { leadScope } from "@/lib/scope";
import { leadPrice } from "@/lib/lead-price";
import { placeWhere } from "@/lib/lead-location";
import { STATUS_LABELS } from "@/components/status-badge";

function quotedPriceOf(lead: { budget: unknown; quotations: Parameters<typeof leadPrice>[1] }): number | null {
  const price = leadPrice(lead.budget, lead.quotations);
  return price.basis === "quoted" ? price.amount : null;
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) return new Response("Unauthorized", { status: 401 });
  const { role, id: userId } = session.user;
  if (role !== "ADMIN" && role !== "SALES") return new Response("Forbidden", { status: 403 });

  // Same search box as the leads list, so "export what I'm looking at" works.
  const params = new URL(request.url).searchParams;
  const q = params.get("q")?.trim();
  // The same state and city filters as the list.
  const place = placeWhere(params.get("state"), params.get("city"));
  const search: Prisma.LeadWhereInput = q
    ? {
        OR: [
          { customerName: { contains: q, mode: "insensitive" } },
          { phone: { contains: q } },
          { email: { contains: q, mode: "insensitive" } },
          { address: { contains: q, mode: "insensitive" } },
          { siteAddress: { contains: q, mode: "insensitive" } },
          { city: { contains: q, mode: "insensitive" } },
          { state: { contains: q, mode: "insensitive" } },
          { contacts: { some: { OR: [{ name: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } } },
        ],
      }
    : {};

  const leads = await prisma.lead.findMany({
    where: { AND: [leadScope(role, userId), search, place] },
    include: {
      assignedTo: { select: { name: true } },
      dealer: { select: { name: true } },
      contacts: { select: { name: true, role: true, phone: true }, orderBy: { createdAt: "asc" } },
      followUps: { select: { followUpDate: true, nextFollowUpDate: true }, orderBy: { followUpDate: "desc" }, take: 1 },
      quotations: { select: { id: true, quoteNumber: true, status: true, grandTotal: true, createdAt: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const rows: unknown[][] = [
    [
      "Customer name", "Their role", "Phone", "Email", "Address", "Exact site address", "State", "City",
      "Product category", "Budget", "Quoted price", "Source", "Status", "Owner", "Dealer", "Created on",
      "Last follow-up", "Next follow-up", "Requirement notes", "Project stage", "Referred by", "Competitor",
      "Other contacts",
    ],
    ...leads.map((l) => [
      l.customerName,
      l.contactRole,
      l.phone,
      l.email,
      l.address,
      l.siteAddress,
      l.state,
      l.city,
      l.productCategory,
      l.budget === null ? null : Number(l.budget),
      // The exact price of the lead's quotation, which the estimated Budget column is not.
      quotedPriceOf(l),
      l.source,
      STATUS_LABELS[l.status],
      l.assignedTo?.name,
      l.dealer?.name,
      formatDate(l.createdAt),
      l.followUps[0] ? formatDate(l.followUps[0].followUpDate) : null,
      l.followUps[0]?.nextFollowUpDate ? formatDate(l.followUps[0].nextFollowUpDate) : null,
      l.requirementNotes,
      l.projectStage,
      l.referredBy,
      l.competitor,
      l.contacts.map((c) => [c.name, c.role ? `(${c.role})` : "", c.phone ?? ""].filter(Boolean).join(" ")).join("; "),
    ]),
  ];

  await logActivity({
    userId,
    action: "LEADS_EXPORTED",
    entityType: "Lead",
    entityId: "export",
    details: { count: leads.length, search: q ?? null, state: params.get("state"), city: params.get("city") },
  });

  return new Response("﻿" + toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="adreco-leads-${toDateInput(new Date())}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
