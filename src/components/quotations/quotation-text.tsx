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

/** From this many lines on, the technical details are set in two columns, so that a machine's full sheet does not run down the page. */
const TWO_COLUMNS_FROM = 9;

/**
 * The technical details under a line item: one "Label: value" per line, the label a little stronger. A long list (the
 * full specification of a machine has over twenty rows) is set in two columns, read down the first and then the second.
 */
export function SpecList({ text, className = "" }: { text: string | null | undefined; className?: string }) {
  const lines = (text ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
  if (lines.length === 0) return null;
  const columns = lines.length >= TWO_COLUMNS_FROM ? "sm:columns-2 sm:gap-x-6 print:columns-2 print:gap-x-4" : "";
  return (
    <ul className={`mt-1 space-y-px text-[11px] leading-snug text-slate-600 ${columns} ${className}`} data-testid="spec-list">
      {lines.map((line, i) => {
        const colon = line.indexOf(":");
        return colon > 0 ? (
          <li key={i} className="break-inside-avoid">
            <span className="font-medium text-slate-700">{line.slice(0, colon)}:</span> {line.slice(colon + 1).trim()}
          </li>
        ) : (
          <li key={i} className="break-inside-avoid">
            {line}
          </li>
        );
      })}
    </ul>
  );
}
