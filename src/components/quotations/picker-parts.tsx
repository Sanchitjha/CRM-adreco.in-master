"use client";

import type { ReactNode } from "react";

/* The small pieces the step by step pickers are made of: a numbered step, a list to choose one value from (or a box to type it in
 * when the company's list is empty), and a row of boxes to tick two or three insulations together. */

/** One numbered step: the order the company's sheet gives, left to right. */
export function Step({ n, label, htmlFor, children }: { n: number; label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-500">
        <span className="flex size-4 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-600">{n}</span>
        {label}
      </label>
      {children}
    </div>
  );
}

/** A list to choose one value from; when the company's list is empty, the value is typed instead. */
export function PickOrType({
  id,
  label,
  options,
  value,
  onChange,
  disabled,
  typePlaceholder,
}: {
  id: string;
  label: string;
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  typePlaceholder: string;
}) {
  if (options.length === 0) {
    return (
      <input id={id} aria-label={label} className="input py-1.5 text-sm" value={value} disabled={disabled} placeholder={typePlaceholder} onChange={(e) => onChange(e.target.value)} />
    );
  }
  return (
    <select id={id} aria-label={label} className="select py-1.5 text-sm" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
      <option value="">Choose…</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

/** Insulation: two or three of the choices can be taken together. When the company's list is empty it is typed. */
export function InsulationChoice({
  name,
  label,
  options,
  value,
  onChange,
  disabled,
  placeholder = "e.g. Nitrile 19 mm",
}: {
  name: string;
  label: string;
  options: readonly string[];
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
  /** What the box says when the company's list is empty and the values are typed. */
  placeholder?: string;
}) {
  if (options.length === 0) {
    return (
      <input
        aria-label={label}
        className="input py-1.5 text-sm"
        value={value.join(", ")}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value.split(",").map((s) => s.trim()).filter(Boolean))}
      />
    );
  }
  return (
    <fieldset aria-label={label} className="flex flex-wrap gap-x-3 gap-y-1" disabled={disabled}>
      {options.map((o) => (
        <label key={o} className="flex cursor-pointer items-center gap-1.5 text-sm text-slate-700">
          <input
            type="checkbox"
            name={name}
            value={o}
            checked={value.includes(o)}
            onChange={(e) => onChange(e.target.checked ? [...value, o] : value.filter((v) => v !== o))}
            className="size-4 rounded border-slate-300 accent-[var(--primary)]"
          />
          {o}
        </label>
      ))}
    </fieldset>
  );
}
