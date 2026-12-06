"use client";

import { startTransition, useActionState, useState, useSyncExternalStore, type FormEvent } from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { updateStandardPoints } from "@/app/(dashboard)/settings/actions";
import { INITIAL_ACTION_STATE } from "@/lib/action-state";
import { pointRows, pointsText, type PointRow } from "@/lib/quotation-points";
import { PointsEditor } from "@/components/quotations/points-editor";
import { SUGGESTED_STANDARD_POINTS } from "@/components/quotations/suggested-points";

/**
 * The company's standard points under Settings: the same list as on a quotation (points and headings, each changed where
 * it stands), saved as the list every new quotation starts with.
 */
export function StandardPointsForm({ initial }: { initial: PointRow[] }) {
  const [state, formAction, pending] = useActionState(updateStandardPoints, INITIAL_ACTION_STATE);
  const [rows, setRows] = useState<PointRow[]>(initial);

  // Until the page has hydrated there is no handler yet, so hold the button back rather than let the browser post the form.
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  // Dispatching by hand keeps what was typed when the server refuses it. What is sent is tidied the way it is saved, so
  // the list on screen then matches what was kept (empty rows gone, numbers in front of a point taken off).
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setRows(pointRows(pointsText(rows)));
    startTransition(() => formAction(data));
  }

  return (
    <form method="post" onSubmit={handleSubmit} className="space-y-4">
      <PointsEditor rows={rows} onChange={setRows} fieldName="standardPoints" kind="standard" suggested={SUGGESTED_STANDARD_POINTS} />

      {state.error && (
        <p className="form-error flex items-center gap-2" role="alert">
          <TriangleAlert className="size-4 shrink-0" />
          {state.error}
        </p>
      )}
      {!state.error && state.message && (
        <p className="flex items-center gap-2 text-sm text-emerald-600" role="status">
          <CircleCheck className="size-4 shrink-0" />
          {state.message}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending || !hydrated} className="btn btn-primary">
          {pending ? "Saving…" : "Save standard points"}
        </button>
      </div>
    </form>
  );
}
