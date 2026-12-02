import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Plus, Contact, Search, LayoutGrid, List, Download, FileUp, MapPin } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { StatusBadge } from "@/components/status-badge";
import { PageHeader, Card, Avatar, EmptyState, Badge } from "@/components/ui";
import { formatINR } from "@/lib/utils";
import { daysSince } from "@/lib/dates";
import { LeadKanban, type KanbanLead } from "@/components/leads/lead-kanban";
import { WhatsAppAction } from "@/components/whatsapp/whatsapp-modal";
import { generateHeuristicInsight } from "@/lib/ai";
import { leadPrice } from "@/lib/lead-price";
import { normaliseState } from "@/lib/indian-states";
import { NO_STATE, leadsHref, placeLabel, placeOptions, placeWhere } from "@/lib/lead-location";
import { leadPlaceRows } from "@/lib/lead-location-data";
import { LeadLocationFilter } from "@/components/leads/lead-location-filter";

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; view?: string; show?: string; state?: string; city?: string }>;
}) {
  const { q, view, show, state, city } = await searchParams;
  // Customers added from the installed base are kept out of the sales pipeline and listed on their own.
  const existing = show === "existing";
  const isTableView = existing || view === "table";
  const session = await auth();
  const role = session!.user.role;

  const scope: Prisma.LeadWhereInput = { existingCustomer: existing, ...(role === "ADMIN" ? {} : { assignedToId: session!.user.id }) };

  // The state and city filters. A state that is not one of the Indian states is ignored rather than matching nothing.
  const stateParam = state === NO_STATE ? NO_STATE : (normaliseState(state) ?? "");
  const cityParam = (city ?? "").trim();
  const placeActive = stateParam !== "" || cityParam !== "";
  const place = placeWhere(stateParam, cityParam);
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
    where: { AND: [scope, search, place] },
    include: {
      assignedTo: true,
      followUps: { select: { id: true, followUpDate: true }, orderBy: { followUpDate: "desc" }, take: 1 },
      siteSurveys: { select: { id: true }, take: 1 },
      // Every quotation is loaded, because the price shown is the one a lead's quotations settle on (see lib/lead-price).
      quotations: { select: { id: true, quoteNumber: true, status: true, grandTotal: true, createdAt: true } },
      // The newest follow-up is all that is loaded above, so the number of them is counted here. The score needs it.
      _count: { select: { followUps: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  // What the state and city filters offer: counted over the whole list, not only what is showing, so choosing a state
  // does not make the other states disappear.
  const placeChoices = placeOptions(await leadPlaceRows(scope));

  // Map to KanbanLead with instant heuristic scoring (zero external LLM rate-limit latency)
  const kanbanLeads: KanbanLead[] = leads.map((l) => {
    const lastFollowUp = l.followUps[0];
    const daysSinceFollowUp = lastFollowUp ? daysSince(lastFollowUp.followUpDate) : null;
    // The exact price of the quotation once there is one; the estimated budget only until then.
    const price = leadPrice(l.budget, l.quotations);
    const quotedAmount = price.basis === "quoted" ? price.amount : null;

    const insight = generateHeuristicInsight({
      id: l.id,
      customerName: l.customerName,
      phone: l.phone,
      email: l.email,
      productCategory: l.productCategory,
      budget: l.budget ? Number(l.budget) : null,
      status: l.status,
      createdAt: l.createdAt,
      requirementNotes: l.requirementNotes,
      hasSurvey: l.siteSurveys.length > 0,
      hasQuotation: l.quotations.length > 0,
      quotationAmount: quotedAmount,
      followUpCount: l._count.followUps,
      lastFollowUpDaysAgo: daysSinceFollowUp,
    });

    return {
      id: l.id,
      customerName: l.customerName,
      phone: l.phone,
      email: l.email,
      productCategory: l.productCategory,
      budget: l.budget ? Number(l.budget) : null,
      status: l.status,
      createdAt: l.createdAt.toISOString(),
      assignedToName: l.assignedTo?.name ?? null,
      assignedToId: l.assignedToId,
      followUpCount: l._count.followUps,
      lastFollowUpDaysAgo: daysSinceFollowUp,
      hasSurvey: l.siteSurveys.length > 0,
      hasQuotation: l.quotations.length > 0,
      quotationAmount: quotedAmount,
      dealValue: price.amount,
      dealBasis: price.basis,
      quoteNumber: price.quote?.quoteNumber ?? null,
      location: placeLabel(l) || null,
      aiScore: insight.score,
      aiWinProbability: insight.winProbability,
    };
  });

  const cols = role === "ADMIN" ? 7 : 6;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Contact}
        title={existing ? "Existing customers" : "Leads & Sales Pipeline"}
        description={
          existing
            ? "Customers added from the installed base, with machines and warranty. They are not part of the sales pipeline or its figures."
            : "Pipeline management, WhatsApp omnichannel chat and an AI lead advisor."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {/* Pipeline or existing customers */}
            <div className="flex items-center rounded-lg border border-[var(--border)] bg-slate-100 p-0.5 text-xs font-semibold">
              <Link
                href={leadsHref({ q, state: stateParam, city: cityParam })}
                className={`rounded-md px-2.5 py-1.5 pointer-coarse:py-2.5 transition ${!existing ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-900"}`}
              >
                Sales pipeline
              </Link>
              <Link
                href={leadsHref({ show: "existing", q, state: stateParam, city: cityParam })}
                className={`rounded-md px-2.5 py-1.5 pointer-coarse:py-2.5 transition ${existing ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-900"}`}
              >
                Existing customers
              </Link>
            </div>

            {/* View Switcher */}
            {!existing && (
            <div className="flex items-center rounded-lg border border-[var(--border)] bg-slate-100 p-0.5 text-xs font-semibold">
              <Link
                href={leadsHref({ q, state: stateParam, city: cityParam })}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 pointer-coarse:py-2.5 transition ${
                  !isTableView
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <LayoutGrid className="size-3.5" />
                <span>Kanban</span>
              </Link>
              <Link
                href={leadsHref({ view: "table", q, state: stateParam, city: cityParam })}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 pointer-coarse:py-2.5 transition ${
                  isTableView
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <List className="size-3.5" />
                <span>List</span>
              </Link>
            </div>
            )}

            {(role === "ADMIN" || role === "SALES") && (
              <>
                <Link href="/leads/import" className="btn btn-secondary hidden sm:inline-flex">
                  <FileUp className="size-4" />
                  Import
                </Link>
                {/* A plain link, not <Link>: prefetching would trigger the export (and its audit entry). */}
                <a
                  href={leadsHref({ q, state: stateParam, city: cityParam }, "/leads/export")}
                  className="btn btn-secondary hidden sm:inline-flex"
                >
                  <Download className="size-4" />
                  Export
                </a>
              </>
            )}

            <Link href="/leads/new" className="btn btn-primary">
              <Plus className="size-4" />
              New lead
            </Link>
          </div>
        }
      />

      {q && (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Search className="size-4" />
          <span>
            {leads.length} result{leads.length === 1 ? "" : "s"} for
          </span>
          <Badge tone="brand">{q}</Badge>
          <Link
            href={leadsHref({ view, show, state: stateParam, city: cityParam })}
            className="text-brand-600 hover:text-brand-700"
          >
            Clear
          </Link>
        </div>
      )}

      {/* View the leads of one state or city */}
      {placeChoices.states.length + placeChoices.noState > 0 && (
        <LeadLocationFilter options={placeChoices} state={stateParam} city={cityParam} keep={{ q, view, show }} />
      )}
      {placeActive && (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <MapPin className="size-4" />
          <span>
            {leads.length} lead{leads.length === 1 ? "" : "s"} in
          </span>
          <Badge tone="brand">
            {stateParam === NO_STATE
              ? ["no state saved", cityParam].filter(Boolean).join(", ")
              : placeLabel({ city: cityParam, state: stateParam })}
          </Badge>
        </div>
      )}

      {/* Conditional View: Kanban board vs Table */}
      {!isTableView ? (
        <LeadKanban initialLeads={kanbanLeads} canEdit={role === "ADMIN" || role === "SALES"} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table min-w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-slate-50/70 text-left">
                  <th className="px-5 py-3 font-medium text-slate-500">Customer</th>
                  <th className="px-5 py-3 font-medium text-slate-500">Phone / WhatsApp</th>
                  <th className="px-5 py-3 font-medium text-slate-500">Category</th>
                  <th className="px-5 py-3 font-medium text-slate-500">Price</th>
                  <th className="px-5 py-3 font-medium text-slate-500">Status</th>
                  {role === "ADMIN" && <th className="px-5 py-3 font-medium text-slate-500">Assigned to</th>}
                  <th className="px-5 py-3 text-right font-medium text-slate-500">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {leads.length === 0 ? (
                  <tr>
                    <td colSpan={cols} className="p-0">
                      <EmptyState
                        icon={Contact}
                        title={q || placeActive ? "No matching leads" : "No leads yet"}
                        description={
                          placeActive
                            ? "No lead is saved for this place. Leads entered before states and cities were added have none yet: search by the city name, or open a lead and fill in its location."
                            : q
                              ? "Try a different name, phone or email."
                              : "Create your first lead to get started."
                        }
                      />
                    </td>
                  </tr>
                ) : (
                  leads.map((lead) => {
                    const price = leadPrice(lead.budget, lead.quotations);
                    return (
                    <tr key={lead.id} className="transition hover:bg-slate-50/70">
                      <td className="px-5 py-3" data-label="Customer">
                        <div className="flex items-center gap-3">
                          <Avatar name={lead.customerName} />
                          <div className="min-w-0">
                            <Link href={`/leads/${lead.id}`} className="font-medium text-slate-800 hover:text-brand-600">
                              {lead.customerName}
                            </Link>
                            {lead.email && <div className="truncate text-xs text-slate-400">{lead.email}</div>}
                            {/* Where the project is, under the name so that the table keeps its width */}
                            {placeLabel(lead) && (
                              <div className="flex items-center gap-1 text-xs text-slate-400" data-place>
                                <MapPin className="size-3 shrink-0" />
                                <span className="truncate">{placeLabel(lead)}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-slate-600" data-label="Phone">
                        <div className="flex items-center gap-2">
                          <span>{lead.phone}</span>
                          <WhatsAppAction
                            customerName={lead.customerName}
                            phone={lead.phone}
                            leadId={lead.id}
                            productCategory={lead.productCategory}
                            budget={lead.budget ? Number(lead.budget) : null}
                            variant="icon"
                          />
                        </div>
                      </td>
                      <td className="px-5 py-3 text-slate-600" data-label="Category">{lead.productCategory ?? "—"}</td>
                      <td className="px-5 py-3" data-label="Price">
                        {price.amount ? (
                          <>
                            <div className="font-semibold text-slate-800">{formatINR(price.amount)}</div>
                            <div className="text-xs text-slate-400">
                              {price.basis === "quoted" ? `Quoted · ${price.quote?.quoteNumber}` : "Estimate"}
                            </div>
                          </>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3" data-label="Status">
                        <StatusBadge status={lead.status} />
                      </td>
                      {role === "ADMIN" && (
                        <td className="px-5 py-3 text-slate-600" data-label="Assigned to">
                          {lead.assignedTo?.name ?? <span className="text-slate-400">Unassigned</span>}
                        </td>
                      )}
                      <td className="px-5 py-3 text-right text-slate-400" data-label="Created">
                        {lead.createdAt.toLocaleDateString("en-IN")}
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
