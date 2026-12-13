-- The text of an uploaded PDF, read in the browser after the upload, so that the AI advisor can be told what a quotation
-- that was sent before the CRM offered. Nothing changes for the documents already there: they have no text until somebody
-- presses "Let the AI read this" on them.
ALTER TABLE "Document" ADD COLUMN "extractedText" TEXT;
