// A titled part of a form that opens / closes with its header button (the optional ETA fields of the branch, unit,
// customer and product forms).
// Usage:
//   <CollapsibleSection
//     title="بيانات الفاتورة الإلكترونية"
//     note="اختياري: للفاتورة الإلكترونية بتاعة مصلحة الضرائب"
//     defaultOpen={hasAnyValue(form, ETA_KEYS)}   // starts open when one of its fields has a value
//     forceOpen={Boolean(fieldErrors.nationalId)} // optional: stays open while a field inside shows an error
//     className="sm:col-span-2"                   // its place in the form grid
//   >
//     <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">...the fields...</div>
//   </CollapsibleSection>
// Closed = the content is not rendered; the form state lives in the parent, so nothing typed is lost.
import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";

function CollapsibleSection({ title, note, defaultOpen = false, forceOpen = false, className = "", children }) {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();
  const isOpen = open || forceOpen;

  return (
    <section className={`rounded-lg border border-slate-200 ${className}`}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={() => setOpen(!isOpen)}
        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <ChevronDown
          size={18}
          aria-hidden="true"
          className={`shrink-0 text-slate-500 transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
        <span>
          <span className="block text-sm font-semibold text-slate-700">{title}</span>
          {note && <span className="block text-xs text-slate-500">{note}</span>}
        </span>
      </button>
      {isOpen && (
        <div id={contentId} className="border-t border-slate-200 p-3">
          {children}
        </div>
      )}
    </section>
  );
}

export default CollapsibleSection;
