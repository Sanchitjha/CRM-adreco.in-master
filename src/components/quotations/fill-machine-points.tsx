"use client";

import { useActionState } from "react";
import { CircleCheck, Sparkles, TriangleAlert } from "lucide-react";
import { fillMachinePoints } from "@/app/(dashboard)/settings/actions";
import { INITIAL_ACTION_STATE } from "@/lib/action-state";

/**
 * Under Settings: one button that gives every machine without points of its own a suggested set, so that an administrator
 * does not have to open each machine. The result stays on screen after the page has counted the machines again.
 */
export function FillMachinePoints({ total, without }: { total: number; without: number }) {
  const [state, formAction, pending] = useActionState(fillMachinePoints, INITIAL_ACTION_STATE);

  return (
    <div className="space-y-3 text-sm text-slate-600">
      {total === 0 ? (
        <p>There are no machines in the catalog yet. Add them under Products, and their points can be filled in from here.</p>
      ) : without === 0 ? (
        <p>Every machine already has its own points. Change them on a machine&rsquo;s page, under Points on a quotation.</p>
      ) : (
        <>
          <p>
            {without} of {total} {total === 1 ? "machine has" : "machines have"} no points of {total === 1 ? "its" : "their"} own yet, so a quotation gets none for{" "}
            {without === 1 ? "it" : "them"}.
          </p>
          <p>
            This gives {without === 1 ? "that machine" : "each of those machines"} a suggested set: a note on the load its electrical supply
            is sized for and one on how to read its performance, with the machine&rsquo;s own input power, capacity and COP put in. What the
            client provides at the site is in the standard points above. A machine that already has points is not touched, and the points
            of any machine can be changed on its page afterwards.
          </p>
          <form
            action={formAction}
            onSubmit={(event) => {
              if (!window.confirm(`Give suggested points to the ${without} ${without === 1 ? "machine that has" : "machines that have"} none? You can change them on each machine's page afterwards.`)) {
                event.preventDefault();
              }
            }}
          >
            <button type="submit" disabled={pending} className="btn btn-primary btn-sm">
              <Sparkles className="size-3.5" />
              {pending ? "Working…" : "Give them suggested points"}
            </button>
          </form>
        </>
      )}

      {state.error && (
        <p role="alert" className="form-error flex items-center gap-2">
          <TriangleAlert className="size-4 shrink-0" />
          {state.error}
        </p>
      )}
      {!state.error && state.message && (
        <p role="status" className="flex items-center gap-2 text-emerald-600">
          <CircleCheck className="size-4 shrink-0" />
          {state.message}
        </p>
      )}
    </div>
  );
}
