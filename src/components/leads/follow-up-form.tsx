"use client";

import { startTransition, useActionState, useEffect, useRef, useSyncExternalStore } from "react";
import { CircleCheck } from "lucide-react";
import { addFollowUp } from "@/app/(dashboard)/leads/actions";
import { INITIAL_ACTION_STATE } from "@/lib/action-state";

/** `minDate` is today's date ("YYYY-MM-DD", Indian calendar), so the date picker leaves earlier days unselectable. */
export function FollowUpForm({ leadId, minDate }: { leadId: string; minDate: string }) {
  const [state, formAction, pending] = useActionState(addFollowUp, INITIAL_ACTION_STATE);
  const formRef = useRef<HTMLFormElement>(null);

  // Clear the form once the follow-up is saved, and only then: when the server refuses something, such as a date that
  // has passed, what was typed stays so that it can be corrected.
  useEffect(() => {
    if (state.message && !state.error) formRef.current?.reset();
  }, [state]);

  // Submitting through the action prop makes React clear every field once the action returns, even when the server
  // refused the input, and the note that goes with a refused date would be lost. Dispatching by hand keeps it.
  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  // Until the page has hydrated there is no handler yet, so hold the button back rather than let the browser post the
  // form natively.
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  return (
    <form ref={formRef} method="post" onSubmit={handleSubmit} className="space-y-3">
      <input type="hidden" name="leadId" value={leadId} />

      <div>
        <label className="label" htmlFor="note">
          Note
        </label>
        <textarea id="note" name="note" required rows={2} className="textarea" placeholder="What was discussed?" />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="nextFollowUpDate">
            Next follow-up date
          </label>
          <input
            type="date"
            id="nextFollowUpDate"
            name="nextFollowUpDate"
            min={minDate}
            aria-describedby="nextFollowUpHint"
            className="input"
          />
          <p id="nextFollowUpHint" className="mt-1 text-xs text-slate-400">
            Today or a later date.
          </p>
        </div>
        <div>
          <label className="label" htmlFor="outcome">
            Outcome
          </label>
          <input
            type="text"
            id="outcome"
            name="outcome"
            placeholder="e.g. Interested, asked for quote"
            className="input"
          />
        </div>
      </div>

      {state.error && <p className="form-error">{state.error}</p>}
      {!state.error && state.message && (
        <p className="flex items-center gap-2 text-sm text-emerald-600" role="status">
          <CircleCheck className="size-4 shrink-0" />
          {state.message}
        </p>
      )}

      <button type="submit" disabled={pending || !hydrated} className="btn btn-primary btn-sm">
        {pending ? "Saving…" : "Log follow-up"}
      </button>
    </form>
  );
}
