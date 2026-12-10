import { pointRows, pointSections } from "@/lib/quotation-points";

/**
 * The points of a quotation as a numbered list. A heading, such as Payment, is not a point: it is printed in bold without a
 * number, and the points under it are numbered from 1 again, except that a heading with a single point under it shows the
 * point as a plain paragraph, as a document does ("Validity", then its sentence), since a lone "1." says nothing. A single
 * point with no heading, such as an older quotation's one paragraph of terms, is shown as it is. Used on the quotation page
 * and on the printed copy.
 */
export function PointsList({ text, className = "" }: { text: string | null | undefined; className?: string }) {
  const rows = pointRows(text);
  if (rows.length === 0) return null;

  if (!rows.some((row) => row.heading)) {
    if (rows.length === 1) return <p className={className}>{rows[0].text}</p>;
    return (
      <ol className={`list-decimal space-y-0.5 pl-5 ${className}`}>
        {rows.map((row, i) => (
          <li key={i} className="break-inside-avoid">
            {row.text}
          </li>
        ))}
      </ol>
    );
  }

  return (
    <div className={className}>
      {pointSections(rows).map((section, i) => (
        <div key={i} className={i > 0 ? "mt-2.5" : ""}>
          {section.heading && <h3 className="break-after-avoid font-semibold text-slate-900">{section.heading}</h3>}
          {section.heading && section.points.length === 1 ? (
            <p className="mt-0.5 break-inside-avoid">{section.points[0]}</p>
          ) : (
            section.points.length > 0 && (
              <ol className={`list-decimal space-y-0.5 pl-5 ${section.heading ? "mt-0.5" : ""}`}>
                {section.points.map((point, j) => (
                  <li key={j} className="break-inside-avoid">
                    {point}
                  </li>
                ))}
              </ol>
            )
          )}
        </div>
      ))}
    </div>
  );
}

/** The technical details under a line item: one "Label: value" per line, the label a little stronger. */
export function SpecList({ text, className = "" }: { text: string | null | undefined; className?: string }) {
  const lines = (text ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
  if (lines.length === 0) return null;
  return (
    <ul className={`mt-1 space-y-px text-[11px] leading-snug text-slate-600 ${className}`}>
      {lines.map((line, i) => {
        const colon = line.indexOf(":");
        return colon > 0 ? (
          <li key={i}>
            <span className="font-medium text-slate-700">{line.slice(0, colon)}:</span> {line.slice(colon + 1).trim()}
          </li>
        ) : (
          <li key={i}>{line}</li>
        );
      })}
    </ul>
  );
}
