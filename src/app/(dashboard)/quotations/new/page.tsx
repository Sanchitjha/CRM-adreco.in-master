import Link from "next/link";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { ArrowLeft, FileText } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { canAccessQuotations, canManage } from "@/lib/rbac";
import { loadCatalogProducts } from "@/lib/quotation-catalog";
import { getCompanyProfile, getSelectionLists } from "@/lib/settings";
import { pointRows } from "@/lib/quotation-points";
import { PageHeader, Card, EmptyState } from "@/components/ui";
import { QuotationForm } from "@/components/quotations/quotation-form";

export default async function NewQuotationPage({
  searchParams,
}: {
  searchParams: Promise<{ leadId?: string; surveyId?: string }>;
}) {
  const session = await auth();
  const { role, id: userId } = session!.user;
  if (!canAccessQuotations(role)) redirect("/");

  const { leadId, surveyId } = await searchParams;

  const leadWhere: Prisma.LeadWhereInput = role === "SALES" ? { assignedToId: userId } : {};
  const leads = await prisma.lead.findMany({
    where: leadWhere,
    select: { id: true, customerName: true },
    orderBy: { createdAt: "desc" },
  });

  // Active catalog products the quote can be built from (only for roles that may see prices).
  const products = await loadCatalogProducts(role);
  // The pick-lists of the step by step picker (capacities by heat pump type, tank and pipe choices).
  const selectionLists = await getSelectionLists();
  // A new quotation starts with the company's standard points (Settings, Standard quotation points).
  const standardPoints = pointRows((await getCompanyProfile())?.standardPoints);

  const lockedLeadId = leadId && leads.some((l) => l.id === leadId) ? leadId : undefined;

  // Only carry a survey through if it belongs to the locked lead.
  let lockedSurveyId: string | undefined;
  if (lockedLeadId && surveyId) {
    const survey = await prisma.siteSurvey.findUnique({ where: { id: surveyId }, select: { leadId: true } });
    if (survey && survey.leadId === lockedLeadId) lockedSurveyId = surveyId;
  }

  return (
    <div className="space-y-6">
      <Link
        href={lockedLeadId ? `/leads/${lockedLeadId}` : "/quotations"}
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 pointer-coarse:min-h-10"
      >
        <ArrowLeft className="size-4" />
        {lockedLeadId ? "Back to lead" : "Back to quotations"}
      </Link>

      <PageHeader
        icon={FileText}
        title="New quotation"
        description="Build a line-item quote with discount, GST and charges."
      />

      <Card className="p-6">
        {leads.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No leads to quote yet"
            description="Create a lead first, then prepare its quotation."
            action={
              <Link href="/leads/new" className="btn btn-primary">
                Create a lead
              </Link>
            }
          />
        ) : (
          <QuotationForm
            leads={leads}
            products={products}
            selectionLists={selectionLists}
            standardPoints={standardPoints}
            canSaveStandardPoints={canManage(role, "settings")}
            lockedLeadId={lockedLeadId}
            lockedSurveyId={lockedSurveyId}
          />
        )}
      </Card>
    </div>
  );
}
