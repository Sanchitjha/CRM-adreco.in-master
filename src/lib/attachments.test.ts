import { describe, expect, it } from "vitest";
import type { Role } from "@prisma/client";
import {
  ATTACHMENT_MAX_BYTES,
  MAX_ATTACHMENTS_PER_ITEM,
  MAX_SHEETS_PER_QUOTATION,
  SHEET_ACCEPT,
  attachmentKey,
  attachmentPath,
  attachmentRights,
  checkUpload,
  formatBytes,
  isAttachmentEntity,
  isPrintedSheet,
  keyBelongsTo,
  maxAttachmentsFor,
  resolveContentType,
  safeFileName,
  sheetKindOf,
  type AttachmentFacts,
} from "./attachments";

const MB = 1024 * 1024;

describe("resolveContentType", () => {
  it("accepts the types a browser reports for photos, videos and documents", () => {
    expect(resolveContentType("a.jpg", "image/jpeg")).toBe("image/jpeg");
    expect(resolveContentType("a.mp4", "video/mp4")).toBe("video/mp4");
    expect(resolveContentType("a.pdf", "application/pdf")).toBe("application/pdf");
  });

  it("ignores a charset suffix and letter case", () => {
    expect(resolveContentType("a.pdf", "Application/PDF; charset=utf-8")).toBe("application/pdf");
  });

  it("falls back to the extension when the browser reports nothing useful", () => {
    expect(resolveContentType("IMG_0001.HEIC", "")).toBe("image/heic");
    expect(resolveContentType("clip.MOV", "application/octet-stream")).toBe("video/quicktime");
    expect(resolveContentType("sheet.xlsx", undefined)).toContain("spreadsheetml");
  });

  it("refuses what is not a photo, video or document", () => {
    expect(resolveContentType("page.html", "text/html")).toBeNull();
    expect(resolveContentType("logo.svg", "image/svg+xml")).toBeNull();
    expect(resolveContentType("tool.exe", "application/x-msdownload")).toBeNull();
    expect(resolveContentType("noextension", "")).toBeNull();
  });
});

describe("checkUpload", () => {
  it("accepts a normal photo and says what kind it is", () => {
    expect(checkUpload({ fileName: "site.jpg", contentType: "image/jpeg", size: 3 * MB })).toEqual({
      ok: true,
      contentType: "image/jpeg",
      kind: "photo",
    });
  });

  it("gives each kind its own size limit", () => {
    expect(checkUpload({ fileName: "a.jpg", contentType: "image/jpeg", size: ATTACHMENT_MAX_BYTES.photo + 1 }).ok).toBe(false);
    expect(checkUpload({ fileName: "a.mp4", contentType: "video/mp4", size: 100 * MB }).ok).toBe(true);
    expect(checkUpload({ fileName: "a.mp4", contentType: "video/mp4", size: ATTACHMENT_MAX_BYTES.video + 1 }).ok).toBe(false);
    expect(checkUpload({ fileName: "a.pdf", contentType: "application/pdf", size: 26 * MB }).ok).toBe(false);
  });

  it("names the limit in the message", () => {
    const r = checkUpload({ fileName: "a.jpg", contentType: "image/jpeg", size: 16 * MB });
    expect(r.ok === false && r.error).toContain("15 MB");
  });

  it("refuses empty files and unknown types", () => {
    expect(checkUpload({ fileName: "a.jpg", contentType: "image/jpeg", size: 0 }).ok).toBe(false);
    expect(checkUpload({ fileName: "a.html", contentType: "text/html", size: 10 }).ok).toBe(false);
  });
});

describe("safeFileName", () => {
  it("drops folders and odd characters but keeps the extension", () => {
    expect(safeFileName("C:\\Users\\me\\Site photo 1.JPG")).toBe("Site photo 1.JPG");
    expect(safeFileName("../../etc/passwd")).toBe("passwd");
    expect(safeFileName('a"b<c>d.png')).toBe("a_b_c_d.png");
  });

  it("never returns an empty name or a hidden file", () => {
    expect(safeFileName("")).toBe("file");
    expect(safeFileName("...")).toBe("file");
    expect(safeFileName(".env")).toBe("env");
  });

  it("shortens a very long name without losing the extension", () => {
    const out = safeFileName(`${"x".repeat(300)}.jpeg`);
    expect(out.length).toBeLessThanOrEqual(100);
    expect(out.endsWith(".jpeg")).toBe(true);
  });
});

describe("keys", () => {
  it("keeps files under leads/, the only folder the app may write to", () => {
    const key = attachmentKey("SITE_SURVEY", "abc", "id1", "roof view.jpg");
    expect(key).toBe("leads/attachments/site_survey/abc/id1-roof view.jpg");
    expect(key.startsWith("leads/")).toBe(true);
  });

  it("recognises a key made for this item and upload", () => {
    const key = attachmentKey("PRODUCT", "p1", "u1", "a.jpg");
    expect(keyBelongsTo(key, "PRODUCT", "p1", "u1")).toBe(true);
  });

  it("rejects a key from another item, another upload, or one that climbs out", () => {
    const key = attachmentKey("PRODUCT", "p1", "u1", "a.jpg");
    expect(keyBelongsTo(key, "PRODUCT", "p2", "u1")).toBe(false);
    expect(keyBelongsTo(key, "PRODUCT", "p1", "u2")).toBe(false);
    expect(keyBelongsTo(key, "SERVICE_TICKET", "p1", "u1")).toBe(false);
    expect(keyBelongsTo("leads/attachments/product/p1/u1-../../x", "PRODUCT", "p1", "u1")).toBe(false);
  });
});

describe("entities and paths", () => {
  it("knows the five kinds of item", () => {
    expect(isAttachmentEntity("PRODUCT")).toBe(true);
    expect(isAttachmentEntity("QUOTATION")).toBe(true);
    expect(isAttachmentEntity("LEAD")).toBe(false);
    expect(isAttachmentEntity(42)).toBe(false);
  });

  it("sends each kind back to its own page", () => {
    expect(attachmentPath("PRODUCT", "1")).toBe("/products/1");
    expect(attachmentPath("SITE_SURVEY", "1")).toBe("/surveys/1");
    expect(attachmentPath("INSTALLATION", "1")).toBe("/installations/1");
    expect(attachmentPath("SERVICE_TICKET", "1")).toBe("/tickets/1");
    expect(attachmentPath("QUOTATION", "1")).toBe("/quotations/1");
  });
});

describe("the extra sheets of a quotation", () => {
  it("accepts a PDF or a picture a browser can print", () => {
    expect(checkUpload({ fileName: "Technical specification.pdf", contentType: "application/pdf", size: 2 * MB }, "QUOTATION")).toEqual({
      ok: true,
      contentType: "application/pdf",
      kind: "file",
    });
    expect(checkUpload({ fileName: "terms.png", contentType: "image/png", size: MB }, "QUOTATION").ok).toBe(true);
    expect(checkUpload({ fileName: "terms.JPG", contentType: "", size: MB }, "QUOTATION").ok).toBe(true);
  });

  it("refuses what cannot be printed on a page, and says to save it as a PDF", () => {
    for (const [fileName, contentType] of [
      ["scan.heic", "image/heic"],
      ["demo.mp4", "video/mp4"],
      ["terms.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
      ["prices.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
    ]) {
      const r = checkUpload({ fileName, contentType, size: MB }, "QUOTATION");
      expect(r.ok, fileName).toBe(false);
      expect(r.ok === false && r.error, fileName).toContain("PDF");
    }
  });

  it("leaves the other kinds of item as they were: a product may still have a Word file", () => {
    const word = { fileName: "terms.docx", contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", size: MB };
    expect(checkUpload(word, "PRODUCT").ok).toBe(true);
    expect(checkUpload(word).ok).toBe(true);
  });

  it("keeps the size limits of PDFs (25 MB) and pictures (15 MB)", () => {
    expect(checkUpload({ fileName: "a.pdf", contentType: "application/pdf", size: 25 * MB }, "QUOTATION").ok).toBe(true);
    expect(checkUpload({ fileName: "a.pdf", contentType: "application/pdf", size: 26 * MB }, "QUOTATION").ok).toBe(false);
    expect(checkUpload({ fileName: "a.png", contentType: "image/png", size: 16 * MB }, "QUOTATION").ok).toBe(false);
  });

  it("tells a PDF from a picture, and refuses to print anything else", () => {
    expect(sheetKindOf("application/pdf")).toBe("pdf");
    expect(sheetKindOf("image/png")).toBe("image");
    expect(sheetKindOf("image/webp")).toBe("image");
    expect(sheetKindOf("image/heic")).toBeNull();
    expect(sheetKindOf("video/mp4")).toBeNull();
    expect(sheetKindOf("application/msword")).toBeNull();
  });

  it("offers only printable types in the file picker", () => {
    const types = SHEET_ACCEPT.split(",");
    expect(types).toContain("application/pdf");
    expect(types).toContain("image/jpeg");
    expect(types.some((t) => t.startsWith("video/") || t.includes("heic") || t.includes("word"))).toBe(false);
  });

  it("allows ten sheets to a quotation and keeps the old limit for everything else", () => {
    expect(maxAttachmentsFor("QUOTATION")).toBe(MAX_SHEETS_PER_QUOTATION);
    expect(MAX_SHEETS_PER_QUOTATION).toBe(10);
    expect(maxAttachmentsFor("PRODUCT")).toBe(MAX_ATTACHMENTS_PER_ITEM);
  });

  it("stores them under leads/ like every other file", () => {
    expect(attachmentKey("QUOTATION", "q1", "id1", "Terms and conditions.pdf")).toBe(
      "leads/attachments/quotation/q1/id1-Terms and conditions.pdf",
    );
  });
});

describe("the specification sheet of a machine", () => {
  it("is a kind of item of its own, and goes back to the machine's page", () => {
    expect(isAttachmentEntity("PRODUCT_SHEET")).toBe(true);
    expect(attachmentPath("PRODUCT_SHEET", "p1")).toBe("/products/p1");
  });

  it("is one sheet, which a new one replaces", () => {
    expect(maxAttachmentsFor("PRODUCT_SHEET")).toBe(1);
    expect(isPrintedSheet("PRODUCT_SHEET")).toBe(true);
    expect(isPrintedSheet("QUOTATION")).toBe(true);
    expect(isPrintedSheet("PRODUCT")).toBe(false);
  });

  it("accepts a PDF or a picture, the same as an extra sheet, and says what it is when it refuses", () => {
    expect(checkUpload({ fileName: "37 KW Commercial Heat Pump.pdf", contentType: "application/pdf", size: MB }, "PRODUCT_SHEET")).toEqual({
      ok: true,
      contentType: "application/pdf",
      kind: "file",
    });
    expect(checkUpload({ fileName: "sheet.png", contentType: "image/png", size: MB }, "PRODUCT_SHEET").ok).toBe(true);
    const word = checkUpload(
      { fileName: "spec.docx", contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", size: MB },
      "PRODUCT_SHEET",
    );
    expect(word.ok).toBe(false);
    expect(word.ok === false && word.error).toContain("A specification sheet must be a PDF or a picture");
    const extra = checkUpload({ fileName: "spec.docx", contentType: "application/msword", size: MB }, "QUOTATION");
    expect(extra.ok === false && extra.error).toContain("An extra sheet must be a PDF or a picture");
  });

  it("is kept under leads/ in a folder of its own, apart from the machine's photos", () => {
    expect(attachmentKey("PRODUCT_SHEET", "p1", "id1", "37 KW Commercial Heat Pump.pdf")).toBe(
      "leads/attachments/product_sheet/p1/id1-37 KW Commercial Heat Pump.pdf",
    );
    expect(keyBelongsTo("leads/attachments/product_sheet/p1/id1-a.pdf", "PRODUCT_SHEET", "p1", "id1")).toBe(true);
    expect(keyBelongsTo("leads/attachments/product/p1/id1-a.pdf", "PRODUCT_SHEET", "p1", "id1")).toBe(false);
  });

  it("is added and removed by whoever manages the products, and seen by everyone who may open them", () => {
    expect(attachmentRights("PRODUCT_SHEET", facts("SALES"))).toEqual({ view: true, upload: false, removeAny: false });
    expect(attachmentRights("PRODUCT_SHEET", facts("ADMIN", { moduleManage: true }))).toEqual({ view: true, upload: true, removeAny: true });
    expect(attachmentRights("PRODUCT_SHEET", facts("SALES", { moduleView: false })).view).toBe(false);
  });
});

function facts(role: Role, over: Partial<AttachmentFacts> = {}): AttachmentFacts {
  return { role, userId: "me", moduleView: true, moduleManage: false, leadVisible: true, ...over };
}

describe("attachmentRights", () => {
  it("shows nothing to someone who cannot open the module or the lead", () => {
    expect(attachmentRights("PRODUCT", facts("SALES", { moduleView: false }))).toEqual({ view: false, upload: false, removeAny: false });
    expect(attachmentRights("INSTALLATION", facts("SALES", { leadVisible: false })).view).toBe(false);
  });

  it("lets everyone see product files but only managers add or remove them", () => {
    expect(attachmentRights("PRODUCT", facts("SALES"))).toEqual({ view: true, upload: false, removeAny: false });
    expect(attachmentRights("PRODUCT", facts("DESIGN", { moduleManage: true }))).toEqual({ view: true, upload: true, removeAny: true });
  });

  it("follows the survey page: staff, the surveyor, and the sales rep who owns the lead", () => {
    expect(attachmentRights("SITE_SURVEY", facts("ADMIN"))).toEqual({ view: true, upload: true, removeAny: true });
    expect(attachmentRights("SITE_SURVEY", facts("SALES", { assignedToId: "me" }))).toEqual({ view: true, upload: true, removeAny: false });
    expect(attachmentRights("SITE_SURVEY", facts("SALES", { assignedToId: "other", leadOwnerId: "me" }))).toEqual({
      view: true,
      upload: false,
      removeAny: false,
    });
    expect(attachmentRights("SITE_SURVEY", facts("SALES", { assignedToId: "other", leadOwnerId: "other" })).view).toBe(false);
  });

  it("lets the assigned technician add installation photos without managing the job", () => {
    expect(attachmentRights("INSTALLATION", facts("INSTALLATION", { assignedToId: "me" }))).toEqual({ view: true, upload: true, removeAny: false });
    expect(attachmentRights("INSTALLATION", facts("INSTALLATION", { assignedToId: "other" })).upload).toBe(false);
    expect(attachmentRights("INSTALLATION", facts("ADMIN", { moduleManage: true })).removeAny).toBe(true);
  });

  it("lets whoever may edit a quotation add and remove its extra sheets, and everyone who may open it see them", () => {
    expect(attachmentRights("QUOTATION", facts("SALES", { moduleManage: true }))).toEqual({ view: true, upload: true, removeAny: true });
    expect(attachmentRights("QUOTATION", facts("DESIGN"))).toEqual({ view: true, upload: false, removeAny: false });
    expect(attachmentRights("QUOTATION", facts("SALES", { leadVisible: false })).view).toBe(false);
    expect(attachmentRights("QUOTATION", facts("INSTALLATION", { moduleView: false })).view).toBe(false);
  });

  it("lets whoever raised or was given a ticket add photos to it", () => {
    expect(attachmentRights("SERVICE_TICKET", facts("SALES", { createdById: "me" })).upload).toBe(true);
    expect(attachmentRights("SERVICE_TICKET", facts("SERVICE", { assignedToId: "me" })).upload).toBe(true);
    expect(attachmentRights("SERVICE_TICKET", facts("SALES", { createdById: "other", assignedToId: "other" })).upload).toBe(false);
  });
});

describe("formatBytes", () => {
  it("writes sizes the way people read them", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(3 * MB)).toBe("3.0 MB");
    expect(formatBytes(120 * MB)).toBe("120 MB");
  });
});
