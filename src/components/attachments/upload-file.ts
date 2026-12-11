import { confirmAttachment, requestAttachmentUpload } from "@/app/(dashboard)/attachment-actions";

/**
 * Sends one file to storage and records it against an item, the way every upload in the CRM goes: ask the server for a
 * short-lived link (it checks who may add the file and what kind it is), send the file straight to that link, then tell
 * the server it arrived so that it can check and record it. Resolves when the file is recorded; throws an Error whose
 * message says what went wrong, ready to show.
 */
export async function uploadAttachment(entityType: string, entityId: string, file: File): Promise<void> {
  const asked = await requestAttachmentUpload(entityType, entityId, file.name, file.type, file.size);
  if (!asked.ok) throw new Error(asked.error);
  const { ticket } = asked;
  // The link is signed for exactly this content type, so the upload must send the same one.
  const sent = await fetch(ticket.url, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": ticket.contentType },
  });
  if (!sent.ok) throw new Error("The file could not be sent to storage.");
  const done = await confirmAttachment(entityType, entityId, ticket.id, ticket.key, ticket.fileName, ticket.contentType);
  if (!done.ok) throw new Error(done.error);
}
