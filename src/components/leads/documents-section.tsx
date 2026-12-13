"use client";

import { useState, useTransition, type FormEvent } from "react";
import { FileText, Upload, ExternalLink, Plus, Sparkles, Check } from "lucide-react";
import type { DocumentStatus } from "@prisma/client";
import {
  addCustomDocumentRequirement,
  confirmUpload,
  requestDownloadUrl,
  requestUploadUrl,
  saveDocumentText,
  updateDocumentStatus,
} from "@/app/(dashboard)/leads/document-actions";
import { isPdfFile, pdfText } from "@/components/leads/pdf-text";

export type DocumentRow = {
  id: string;
  docType: string;
  status: DocumentStatus;
  fileName: string | null;
  uploadedAt: string | null;
  uploadedByName: string | null;
  /** Whether the text of the file (a PDF) was read, so that the AI advisor knows what is in it. */
  hasText: boolean;
};

const STATUS_OPTIONS: DocumentStatus[] = ["REQUIRED", "RECEIVED", "SUBMITTED", "APPROVED"];

export function DocumentsSection({
  leadId,
  documents,
  canAddRequirement,
}: {
  leadId: string;
  documents: DocumentRow[];
  canAddRequirement: boolean;
}) {
  return (
    <section className="card overflow-hidden">
      <header className="flex items-center gap-2.5 border-b border-[var(--border)] px-5 py-3.5">
        <FileText className="size-4 text-slate-400" />
        <h2 className="text-sm font-semibold text-slate-900">Documents</h2>
      </header>
      <div className="px-5 py-4">
        {documents.length === 0 ? (
          <p className="text-sm text-slate-400">No documents required yet.</p>
        ) : (
          <ul className="space-y-2.5">
            {documents.map((doc) => (
              <DocumentItem key={doc.id} doc={doc} />
            ))}
          </ul>
        )}

        {canAddRequirement && <AddRequirementForm leadId={leadId} />}
      </div>
    </section>
  );
}

/** Reads the text of a PDF and keeps it for the AI advisor; says what came of it (never throws, so an upload is never undone by it). */
async function keepText(documentId: string, data: ArrayBuffer): Promise<string | null> {
  try {
    const text = await pdfText(data);
    if (text.trim() === "") return "No text could be read from this PDF (it may be a scan), so the AI cannot use it.";
    await saveDocumentText(documentId, text);
    return null;
  } catch {
    return "The file is saved, but its text could not be read for the AI.";
  }
}

function DocumentItem({ doc }: { doc: DocumentRow }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    startTransition(async () => {
      try {
        // The signed URL is bound to this exact Content-Type, so the upload must send the same value, including the
        // fallback used when the browser cannot tell what kind of file it is.
        const contentType = file.type || "application/octet-stream";
        const { url, key } = await requestUploadUrl(doc.id, file.name, contentType);
        const res = await fetch(url, { method: "PUT", body: file, headers: { "Content-Type": contentType } });
        if (!res.ok) throw new Error("Upload to storage failed.");
        await confirmUpload(doc.id, key, file.name);
        // A PDF is read right here, from the file in hand, so the AI advisor can use what is in it.
        if (isPdfFile(file.name, file.type)) {
          const problem = await keepText(doc.id, await file.arrayBuffer());
          if (problem) setError(problem);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Upload failed.");
      }
    });
  }

  /** For a PDF uploaded before the AI could read documents: fetch it from storage, read it here, keep its text. */
  function handleLetAiRead() {
    setError(null);
    startTransition(async () => {
      try {
        const url = await requestDownloadUrl(doc.id);
        const res = await fetch(url);
        if (!res.ok) throw new Error("The file could not be fetched from storage.");
        const problem = await keepText(doc.id, await res.arrayBuffer());
        if (problem) setError(problem);
      } catch (err) {
        setError(err instanceof Error ? err.message : "The file could not be read.");
      }
    });
  }

  function handleDownload() {
    setError(null);
    startTransition(async () => {
      try {
        const url = await requestDownloadUrl(doc.id);
        window.open(url, "_blank", "noopener,noreferrer");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not open document.");
      }
    });
  }

  function handleStatusChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const status = e.target.value as DocumentStatus;
    setError(null);
    startTransition(async () => {
      try {
        await updateDocumentStatus(doc.id, status);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not update status.");
      }
    });
  }

  return (
    <li className="flex flex-col gap-2 rounded-lg border border-[var(--border)] bg-slate-50/40 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-slate-800">{doc.docType}</span>
          {doc.fileName && <span className="truncate text-xs text-slate-500">{doc.fileName}</span>}
        </div>
        {doc.uploadedByName && (
          <p className="mt-0.5 text-xs text-slate-400">
            Uploaded by {doc.uploadedByName}
            {doc.uploadedAt ? ` on ${new Date(doc.uploadedAt).toLocaleDateString("en-IN")}` : ""}
          </p>
        )}
        {doc.fileName && isPdfFile(doc.fileName) && doc.hasText && (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-emerald-700" data-testid="ai-read">
            <Check className="size-3" />
            The AI has read this document
          </p>
        )}
        {error && <p className="mt-0.5 text-xs text-rose-600">{error}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <select
          value={doc.status}
          onChange={handleStatusChange}
          disabled={pending}
          aria-label="Document status"
          className="select w-auto py-1.5 text-xs"
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s.charAt(0) + s.slice(1).toLowerCase()}
            </option>
          ))}
        </select>
        {doc.fileName && isPdfFile(doc.fileName) && !doc.hasText && (
          <button
            type="button"
            onClick={handleLetAiRead}
            disabled={pending}
            title="Reads the text of this PDF so that the AI advisor knows what is in it"
            className="btn btn-secondary btn-sm"
          >
            <Sparkles className="size-3.5" />
            {pending ? "Reading…" : "Let the AI read this"}
          </button>
        )}
        {doc.fileName ? (
          <button type="button" onClick={handleDownload} disabled={pending} className="btn btn-secondary btn-sm">
            <ExternalLink className="size-3.5" />
            View
          </button>
        ) : (
          <label className="btn btn-secondary btn-sm cursor-pointer">
            <Upload className="size-3.5" />
            {pending ? "Uploading…" : "Upload"}
            <input type="file" className="hidden" disabled={pending} onChange={handleFileChange} />
          </label>
        )}
      </div>
    </li>
  );
}

function AddRequirementForm({ leadId }: { leadId: string }) {
  const [docType, setDocType] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!docType.trim()) return;
    setError(null);
    startTransition(async () => {
      try {
        await addCustomDocumentRequirement(leadId, docType.trim());
        setDocType("");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not add requirement.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 flex items-center gap-2 border-t border-[var(--border)] pt-3.5">
      <input
        type="text"
        value={docType}
        onChange={(e) => setDocType(e.target.value)}
        placeholder="Add another required document…"
        className="input flex-1 py-1.5 text-sm"
      />
      <button type="submit" disabled={pending} className="btn btn-secondary btn-sm">
        <Plus className="size-3.5" />
        {pending ? "Adding…" : "Add"}
      </button>
      {error && <span className="form-error">{error}</span>}
    </form>
  );
}
