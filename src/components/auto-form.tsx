"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { INITIAL_ACTION_STATE, type ActionState } from "@/lib/action-state";
import { pointRows, type PointRow } from "@/lib/quotation-points";
import { PointsEditor } from "@/components/quotations/points-editor";
import { SUGGESTED_MACHINE_POINTS } from "@/components/quotations/suggested-points";

type Base = { name: string; label: string; hint?: string; span?: 1 | 2 };
type Option = { value: string; label: string };

export type FieldDef =
  | (Base & {
      kind?: "text" | "email" | "tel" | "number" | "date" | "url" | "password";
      required?: boolean;
      placeholder?: string;
      defaultValue?: string | number | null;
      min?: number;
      max?: number;
      step?: string;
      list?: string[];
      autoComplete?: string;
    })
  | (Base & {
      kind: "select";
      options: Option[];
      required?: boolean;
      placeholder?: string;
      defaultValue?: string | null;
    })
  | (Base & {
      kind: "textarea";
      required?: boolean;
      placeholder?: string;
      defaultValue?: string | null;
      rows?: number;
    })
  | (Base & {
      /** A list of points and headings (see quotations/points-editor), sent as one text field, one row to a line. */
      kind: "points";
      defaultValue?: string | null;
      /** "machine" adds a button that fills the list with suggested installation notes, using the machine's details typed on the same form. */
      suggest?: "machine";
    })
  | (Base & { kind: "file"; accept?: string })
  | (Base & { kind: "checkbox"; defaultChecked?: boolean })
  | (Base & { kind: "checkboxes"; options: (Option & { hint?: string; checked?: boolean })[]; emptyText?: string })
  | { kind: "hidden"; name: string; value: string };

export type FormAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;

/**
 * Declarative form: pass field definitions from a server page and a server action, and it renders the inputs,
 * the pending state and the error / success message. Used for every create and edit form in the lifecycle modules.
 */
export function AutoForm({
  action,
  fields,
  submitLabel,
  pendingLabel,
  columns = 2,
  resetOnSuccess,
  compact,
}: {
  action: FormAction;
  fields: FieldDef[];
  submitLabel: string;
  pendingLabel?: string;
  columns?: 1 | 2;
  resetOnSuccess?: boolean;
  compact?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, INITIAL_ACTION_STATE);
  const formRef = useRef<HTMLFormElement>(null);
  // Several forms can share a page and a field name, so each form namespaces its element ids.
  const formId = useId();

  useEffect(() => {
    if (resetOnSuccess && state.message && !state.error) formRef.current?.reset();
  }, [state, resetOnSuccess]);

  // Submitting through the action prop makes React clear every field once the action returns, even when the
  // server rejected the input. Dispatching by hand keeps what the person typed so they can correct it.
  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  // Until the page has hydrated there is no handler yet, so hold the submit button back rather than let the
  // browser post the form natively.
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  return (
    <form ref={formRef} method="post" onSubmit={handleSubmit} className={compact ? "space-y-3" : "space-y-5"}>
      {fields
        .filter((f): f is Extract<FieldDef, { kind: "hidden" }> => f.kind === "hidden")
        .map((f) => (
          <input key={f.name} type="hidden" name={f.name} value={f.value} />
        ))}

      <div className={`grid gap-4 ${columns === 2 ? "sm:grid-cols-2" : ""}`}>
        {fields
          .filter((f): f is Exclude<FieldDef, { kind: "hidden" }> => f.kind !== "hidden")
          .map((f) => (
            <div key={f.name} className={columns === 2 && (f.span === 2 || f.kind === "checkboxes" || f.kind === "points") ? "sm:col-span-2" : ""}>
              <FieldInput field={f} formId={formId} />
            </div>
          ))}
      </div>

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
          {pending ? (pendingLabel ?? "Saving…") : submitLabel}
        </button>
      </div>
    </form>
  );
}

/** A list of points and headings inside a form: it keeps its rows itself and sends them as one hidden field. */
function PointsField({ field }: { field: Extract<FieldDef, { kind: "points" }> }) {
  const [rows, setRows] = useState<PointRow[]>(() => pointRows(field.defaultValue));
  return (
    <div>
      <PointsEditor
        rows={rows}
        onChange={setRows}
        fieldName={field.name}
        kind="product"
        title={field.label}
        // The suggestion reads the machine's details from the form this list sits in, as they are typed when it is pressed.
        suggested={field.suggest === "machine" ? SUGGESTED_MACHINE_POINTS : undefined}
      />
      {field.hint && <p className="mt-1 text-xs text-slate-400">{field.hint}</p>}
    </div>
  );
}

function FieldInput({ field, formId }: { field: Exclude<FieldDef, { kind: "hidden" }>; formId: string }) {
  const id = `${formId}-${field.name}`;
  const required = "required" in field ? field.required : false;

  const label = (
    <label htmlFor={id} className="label">
      {field.label}
      {required && <span className="text-rose-500"> *</span>}
    </label>
  );
  const hint = field.hint ? <p className="mt-1 text-xs text-slate-400">{field.hint}</p> : null;

  switch (field.kind) {
    case "select":
      return (
        <>
          {label}
          <select
            key={field.defaultValue ?? ""}
            id={id}
            name={field.name}
            required={field.required}
            className="select"
            defaultValue={field.defaultValue ?? ""}
          >
            <option value="" disabled={field.required}>
              {field.placeholder ?? "Select…"}
            </option>
            {field.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {hint}
        </>
      );
    case "textarea":
      return (
        <>
          {label}
          <textarea
            id={id}
            name={field.name}
            required={field.required}
            rows={field.rows ?? 3}
            placeholder={field.placeholder}
            defaultValue={field.defaultValue ?? ""}
            className="textarea"
          />
          {hint}
        </>
      );
    case "points":
      return <PointsField field={field} />;
    case "file":
      return (
        <>
          {label}
          <input
            id={id}
            name={field.name}
            type="file"
            accept={field.accept}
            className="input file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1 file:text-sm file:font-medium file:text-slate-700"
          />
          {hint}
        </>
      );
    case "checkbox":
      return (
        <label htmlFor={id} className="flex cursor-pointer items-start gap-2.5 pt-1">
          <input
            id={id}
            name={field.name}
            type="checkbox"
            defaultChecked={field.defaultChecked}
            className="mt-0.5 size-4 rounded border-slate-300 accent-[var(--primary)]"
          />
          <span className="text-sm text-slate-700">
            {field.label}
            {field.hint && <span className="block text-xs text-slate-400">{field.hint}</span>}
          </span>
        </label>
      );
    case "checkboxes":
      return (
        <fieldset>
          <legend className="label">{field.label}</legend>
          {field.options.length === 0 ? (
            <p className="text-sm text-slate-400">{field.emptyText ?? "Nothing to choose from."}</p>
          ) : (
            <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-[var(--border)] p-2">
              {field.options.map((o) => (
                <label
                  key={o.value}
                  className="flex cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    name={field.name}
                    value={o.value}
                    defaultChecked={o.checked}
                    className="mt-0.5 size-4 rounded border-slate-300 accent-[var(--primary)]"
                  />
                  <span className="text-sm text-slate-700">
                    {o.label}
                    {o.hint && <span className="block text-xs text-slate-400">{o.hint}</span>}
                  </span>
                </label>
              ))}
            </div>
          )}
          {hint}
        </fieldset>
      );
    default: {
      const listId = field.list ? `${id}-list` : undefined;
      return (
        <>
          {label}
          <input
            id={id}
            name={field.name}
            type={field.kind ?? "text"}
            required={field.required}
            placeholder={field.placeholder}
            defaultValue={field.defaultValue ?? ""}
            min={field.min}
            max={field.max}
            step={field.step}
            list={listId}
            autoComplete={field.autoComplete}
            className="input"
          />
          {listId && (
            <datalist id={listId}>
              {field.list!.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          )}
          {hint}
        </>
      );
    }
  }
}
