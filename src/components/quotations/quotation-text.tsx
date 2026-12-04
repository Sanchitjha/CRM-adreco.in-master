import { groupPoints } from "@/lib/quotation-points";

/**
 * The points of a quotation as a numbered list. A heading stands above its points without a number, and the numbering
 * starts again at 1 under each heading. A single point with no heading, such as an older quotation's one paragraph of
 * terms, is shown as it is. Used on the quotation page and on the printed copy.
 */
export function PointsList({ text, className = "" }: { text: string | null | undefined; className?: string }) {
  const sections = groupPoints(text);
  if (sections.length === 0) return null;
  if (sections.length === 1 && sections[0].heading === null && sections[0].points.length === 1) {
    return <p className={className}>{sections[0].points[0]}</p>;
  }
  return (
    <div className={`space-y-2 ${className}`}>
      {sections.map((section, s) => (
        <div key={s}>
          {/* break-after-avoid keeps a heading from being left alone at the foot of a printed page. */}
          {section.heading !== null && <p className="break-after-avoid font-semibold text-slate-900">{section.heading}</p>}
          {section.points.length > 0 && (
            <ol className="list-decimal space-y-0.5 pl-5">
              {section.points.map((point, i) => (
                <li key={i} className="break-inside-avoid">
                  {point}
                </li>
              ))}
            </ol>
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
