import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, FileText, FileStack, ExternalLink, ClipboardCheck, Pencil, Printer, ShoppingCart } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { canAccessQuotations, canManage, canView as canViewModule } from "@/lib/rbac";
import { canEditQuotation, canSeeQuotation } from "@/lib/scope";
import { formatINR } from "@/lib/utils";
import { computeQuoteTotals } from "@/lib/validation/quotation";
import { machineSheetProductIds } from "@/lib/machine-sheets";
import { loadMachineSheetStatuses } from "@/lib/quotation-sheets";
import { SectionCard, Avatar } from "@/components/ui";
import { AttachmentsPanel } from "@/components/attachments/attachments-panel";
import { QuoteStatusBadge } from "@/components/quotations/quote-status-badge";
import { QuoteStatusControl } from "@/components/quotations/quote-status-control";
import { PointsList, SpecList } from "@/components/quotations/quotation-text";
import { WhatsAppAction } from "@/components/whatsapp/whatsapp-modal";
import { ActionButton } from "@/components/action-forms";
import { convertQuotationToOrder } from "../../sales-orders/actions";
import { QUOTATION_ITEM_ORDER } from "@/lib/quotation-items";
import { systemLabel } from "@/lib/water-heating";

function SummaryLine({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-center justify-between ${strong ? "border-t border-[var(--border)] pt-2.5" : ""}`}>
      <dt className={strong ? "font-semibold text-slate-900" : "text-slate-500"}>{label}</dt>
      <dd className={`tabular-nums ${strong ? "text-lg font-semibold text-brand-700" : "text-slate-700"}`}>{value}</dd>
    </div>
  );
}

export default async function QuotationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  const { role, id: userId } = session!.user;
  if (!canAccessQuotations(role)) redirect("/");

  const quote = await prisma.quotation.findUnique({
    where: { id },
    include: { lead: true, createdBy: true, siteSurvey: true, items: { orderBy: QUOTATION_ITEM_ORDER }, salesOrder: true },
  });
  if (!quote) notFound();

  if (!canSeeQuotation(role, userId, quote)) notFound();

  const canEdit = canEditQuotation(role, userId, quote);
  // The machines on the quotation and whether each has a specification sheet to print after it.
  const machines = await loadMachineSheetStatuses(machineSheetProductIds(quote.items));
  const canOpenProducts = canViewModule(role, "products");

  const discountPct = Number(quote.discountPct);
  const gstPct = Number(quote.gstPct);
  const totals = computeQuoteTotals({
    items: quote.items.map((i) => ({ quantity: i.quantity, unitPrice: Number(i.unitPrice) })),
    discountPct,
    gstPct,
    installationCharge: Number(quote.installationCharge),
    transportCharge: Number(quote.transportCharge),
  });

  return (
    <div className="space-y-6">
      <Link href="/quotations" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 pointer-coarse:min-h-10">
        <ArrowLeft className="size-4" />
        Back to quotations
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Avatar name={quote.lead.customerName} className="size-12 text-base" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{quote.quoteNumber}</h1>
            <p className="mt-0.5 text-sm text-slate-500">
              {quote.lead.customerName} · Prepared {quote.createdAt.toLocaleDateString("en-IN")} by{" "}
              {quote.createdBy.name} · <span data-testid="quote-system">{systemLabel(quote.systemType)}</span>
            </p>
            {quote.title && (
              <p className="mt-0.5 text-sm font-medium text-slate-700" data-testid="quote-title">
                {quote.title}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <WhatsAppAction
            customerName={quote.lead.customerName}
            phone={quote.lead.phone}
            leadId={quote.lead.id}
            quoteNumber={quote.quoteNumber}
            grandTotal={Number(quote.grandTotal)}
            productCategory={quote.lead.productCategory}
            variant="button"
            label="Send on WhatsApp"
          />
          <QuoteStatusBadge status={quote.status} />
          {canEdit && !quote.salesOrder && (
            <Link href={`/quotations/${quote.id}/edit`} className="btn btn-primary btn-sm">
              <Pencil className="size-3.5" />
              Edit quotation
            </Link>
          )}
          <Link href={`/quotations/${quote.id}/print`} target="_blank" className="btn btn-secondary btn-sm">
            <Printer className="size-3.5" />
            Print / PDF
          </Link>
          <Link href={`/leads/${quote.leadId}`} className="btn btn-secondary btn-sm">
            <ExternalLink className="size-3.5" />
            Open lead
          </Link>
          {quote.siteSurvey && (
            <Link href={`/surveys/${quote.siteSurvey.id}`} className="btn btn-secondary btn-sm">
              <ClipboardCheck className="size-3.5" />
              Survey
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <SectionCard title="Line items" icon={FileText} bodyClassName="p-0">
            <div className="overflow-x-auto">
              <table className="data-table min-w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-slate-50/70 text-left">
                    <th className="px-5 py-2.5 font-medium text-slate-500">Description</th>
                    <th className="px-5 py-2.5 text-right font-medium text-slate-500">Qty</th>
                    <th className="px-5 py-2.5 text-right font-medium text-slate-500">Unit price</th>
                    <th className="px-5 py-2.5 text-right font-medium text-slate-500">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {quote.items.map((i) => (
                    <tr key={i.id}>
                      <td className="px-5 py-3 text-slate-700" data-label="Description">
                        {i.description}
                        <SpecList text={i.specification} />
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums text-slate-600" data-label="Qty">{i.quantity}</td>
                      <td className="px-5 py-3 text-right tabular-nums text-slate-600" data-label="Unit price">{formatINR(Number(i.unitPrice))}</td>
                      <td className="px-5 py-3 text-right font-medium tabular-nums text-slate-800" data-label="Amount">
                        {formatINR(Number(i.lineTotal))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          {(quote.notes || quote.terms) && (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              {quote.notes && (
                <SectionCard title="Notes" icon={FileText}>
                  <p className="whitespace-pre-line text-sm text-slate-700">{quote.notes}</p>
                </SectionCard>
              )}
              {quote.terms && (
                <SectionCard title="Terms and conditions" icon={FileText}>
                  <PointsList text={quote.terms} className="text-sm text-slate-700" />
                </SectionCard>
              )}
            </div>
          )}

          {machines.length > 0 && (
            <SectionCard
              title="Specification sheets of the machines"
              description="The sheet of each machine on this quotation prints after it (Print / PDF), before any extra sheet. A machine's sheet is kept on its product page. A machine that keeps its full specification there brings every row of it under its line instead."
              icon={FileStack}
              bodyClassName="p-0"
            >
              <ul className="divide-y divide-[var(--border)]" data-testid="machine-sheets">
                {machines.map((m) => (
                  <li key={m.productId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800">
                        {m.name} <span className="font-mono text-xs text-slate-400">{m.modelCode}</span>
                      </p>
                      {m.fileName ? (
                        <p className="text-xs text-emerald-700">Sheet: {m.fileName}. It prints after the quotation.</p>
                      ) : m.isSparePart ? (
                        <p className="text-xs text-slate-400">No sheet for this item.</p>
                      ) : m.hasSpecification ? (
                        <p className="text-xs text-emerald-700">Its full specification is under its line on the quotation.</p>
                      ) : (
                        <p className="text-xs text-amber-700">No specification sheet yet, so nothing prints for this machine.</p>
                      )}
                    </div>
                    {canOpenProducts && (
                      <Link href={`/products/${m.productId}`} className="btn btn-secondary btn-sm">
                        {m.fileName ? "Open the machine" : "Add the sheet"}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          <AttachmentsPanel
            entityType="QUOTATION"
            entityId={quote.id}
            variant="sheets"
            description="Other sheets that should print after the quotation, such as a drawing or a brochure. They come after the machines' specification sheets, in the order shown."
          />
        </div>

        <div className="space-y-6">
          <SectionCard title="Summary" icon={FileText}>
            <dl className="space-y-2 text-sm">
              <SummaryLine label="Subtotal" value={formatINR(totals.subtotal)} />
              {totals.discountAmount > 0 && (
                <SummaryLine label={`Discount (${discountPct}%)`} value={`- ${formatINR(totals.discountAmount)}`} />
              )}
              {totals.installationCharge > 0 && (
                <SummaryLine label="Installation" value={formatINR(totals.installationCharge)} />
              )}
              {totals.transportCharge > 0 && <SummaryLine label="Transport" value={formatINR(totals.transportCharge)} />}
              <SummaryLine label={`GST (${gstPct}%)`} value={formatINR(totals.gstAmount)} />
              <SummaryLine label="Grand total" value={formatINR(totals.grandTotal)} strong />
            </dl>
            {quote.validUntil && (
              <p className="mt-4 text-xs text-slate-400">
                Valid until {quote.validUntil.toLocaleDateString("en-IN")}
              </p>
            )}
            {!quote.showPrices && (
              <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600" data-testid="no-prices-note">
                The printed copy shows no prices: it lists the items only. The prices above stay on this quotation.
              </p>
            )}
          </SectionCard>

          {canEdit && (
            <SectionCard title="Status" description="Update as the quote progresses" icon={FileText}>
              <QuoteStatusControl quoteId={quote.id} currentStatus={quote.status} />
            </SectionCard>
          )}

          {(quote.salesOrder || (canManage(role, "salesOrders") && quote.status === "ACCEPTED")) && (
            <SectionCard title="Sales order" description="Confirm the order once the customer accepts" icon={ShoppingCart}>
              {quote.salesOrder ? (
                canViewModule(role, "salesOrders") ? (
                  <Link href={`/sales-orders/${quote.salesOrder.id}`} className="btn btn-secondary w-full">
                    Open {quote.salesOrder.orderNumber}
                  </Link>
                ) : (
                  <p className="text-sm text-slate-700">Converted to order {quote.salesOrder.orderNumber}.</p>
                )
              ) : (
                <ActionButton
                  action={convertQuotationToOrder}
                  hidden={{ quotationId: quote.id }}
                  label="Convert to sales order"
                  pendingLabel="Converting…"
                  variant="primary"
                  small={false}
                />
              )}
            </SectionCard>
          )}
        </div>
      </div>
    </div>
  );
}
