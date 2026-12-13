"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/activity-log";
import { canAccessDepartment } from "@/lib/rbac";
import { documentS3Key, getDownloadUrl, getUploadUrl } from "@/lib/s3";
import type { DocumentStatus } from "@prisma/client";

async function loadDocumentWithAccess(documentId: string) {
  const session = await auth();
  if (!session?.user) return { session: null, document: null, allowed: false };

  const document = await prisma.document.findUnique({
    where: { id: documentId },
    include: { lead: { include: { currentDepartment: true } } },
  });
  if (!document) return { session, document: null, allowed: false };

  const { role, id: userId } = session.user;
  const allowed =
    role === "ADMIN" ||
    document.lead.assignedToId === userId ||
    canAccessDepartment(role, document.lead.currentDepartment?.name);

  return { session, document, allowed };
}

export async function requestUploadUrl(documentId: string, fileName: string, contentType: string) {
  const { document, allowed } = await loadDocumentWithAccess(documentId);
  if (!document || !allowed) throw new Error("You do not have access to this document.");

  const key = documentS3Key(document.leadId, document.id, fileName);
  const url = await getUploadUrl(key, contentType);
  return { url, key };
}

export async function confirmUpload(documentId: string, s3Key: string, fileName: string) {
  const { session, document, allowed } = await loadDocumentWithAccess(documentId);
  if (!document || !allowed || !session?.user) throw new Error("You do not have access to this document.");

  // A new file has none of the text of the one before it: it is read again by the browser after this.
  await prisma.document.update({
    where: { id: documentId },
    data: { s3Key, fileName, status: "RECEIVED", uploadedById: session.user.id, uploadedAt: new Date(), extractedText: null },
  });

  await logActivity({
    userId: session.user.id,
    action: "DOCUMENT_UPLOADED",
    entityType: "Document",
    entityId: documentId,
    details: { fileName, leadId: document.leadId },
  });

  revalidatePath(`/leads/${document.leadId}`);
}

/** The most text of one document that is kept: a quotation of many pages is far less than this. */
const MAX_DOCUMENT_TEXT = 60_000;

/**
 * Keeps the text of an uploaded PDF, which the browser read, so that the AI advisor can be told what a quotation offered (it
 * is told only the item table, with personal details taken out: see src/lib/ai.ts). The text is never shown on a page. Whoever
 * may change the document may do this; a text that is empty (a scan has none) clears what was kept.
 */
export async function saveDocumentText(documentId: string, text: string): Promise<{ characters: number }> {
  const { session, document, allowed } = await loadDocumentWithAccess(documentId);
  if (!document || !allowed || !session?.user) throw new Error("You do not have access to this document.");
  if (!document.s3Key) throw new Error("Upload the file first.");
  if (typeof text !== "string") throw new Error("There is no text to keep.");

  // Postgres cannot keep a NUL character, which some PDFs hold.
  const kept = text.replace(/\u0000/g, "").trim().slice(0, MAX_DOCUMENT_TEXT);
  await prisma.document.update({ where: { id: documentId }, data: { extractedText: kept === "" ? null : kept } });

  await logActivity({
    userId: session.user.id,
    action: "DOCUMENT_TEXT_READ",
    entityType: "Document",
    entityId: documentId,
    details: { fileName: document.fileName ?? "", leadId: document.leadId, characters: kept.length },
  });

  revalidatePath(`/leads/${document.leadId}`);
  return { characters: kept.length };
}

export async function updateDocumentStatus(documentId: string, status: DocumentStatus) {
  const { session, document, allowed } = await loadDocumentWithAccess(documentId);
  if (!document || !allowed || !session?.user) throw new Error("You do not have access to this document.");

  await prisma.document.update({ where: { id: documentId }, data: { status } });

  await logActivity({
    userId: session.user.id,
    action: "DOCUMENT_STATUS_CHANGED",
    entityType: "Document",
    entityId: documentId,
    details: { status, leadId: document.leadId },
  });

  revalidatePath(`/leads/${document.leadId}`);
}

export async function requestDownloadUrl(documentId: string) {
  const { document, allowed } = await loadDocumentWithAccess(documentId);
  if (!document || !allowed || !document.s3Key) throw new Error("Document not available.");
  return getDownloadUrl(document.s3Key);
}

export async function addCustomDocumentRequirement(leadId: string, docType: string) {
  const session = await auth();
  if (!session?.user) throw new Error("Not authenticated.");

  const lead = await prisma.lead.findUnique({ where: { id: leadId }, include: { currentDepartment: true } });
  if (!lead) throw new Error("Lead not found.");

  const allowed =
    session.user.role === "ADMIN" ||
    lead.assignedToId === session.user.id ||
    canAccessDepartment(session.user.role, lead.currentDepartment?.name);
  if (!allowed) throw new Error("You do not have access to this lead.");

  await prisma.document.create({ data: { leadId, docType, status: "REQUIRED" } });
  revalidatePath(`/leads/${leadId}`);
}
