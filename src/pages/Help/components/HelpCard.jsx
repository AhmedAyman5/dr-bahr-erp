// One page of دليل الاستخدام: its title + one-line summary, "افتح الصفحة" (when it has a fixed address) and
// "اقرأ الشرح", which opens the full explanation right under it (HelpSections, the same as the "?" of the page).
import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import HelpSections from "../../../components/help/HelpSections";
import Button from "../../../components/ui/Button";
import PageLink from "../../../components/ui/PageLink";

function HelpCard({ entry, glossary, pageLink }) {
  const [open, setOpen] = useState(false);
  const sectionsId = useId();

  return (
    <article className="rounded-card border border-surface-border bg-surface shadow-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold text-slate-900">{entry.title}</h3>
          <p className="mt-1 text-sm text-slate-600">{entry.oneLine}</p>
        </div>
        <div className="flex items-center gap-4">
          {pageLink && (
            <PageLink to={pageLink} className="rounded text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40">
              افتح الصفحة
            </PageLink>
          )}
          <Button variant="secondary" aria-expanded={open} aria-controls={sectionsId} onClick={() => setOpen(!open)}>
            <ChevronDown size={16} aria-hidden="true" className={`transition-transform ${open ? "rotate-180" : ""}`} />
            اقرأ الشرح
          </Button>
        </div>
      </div>
      {open && (
        <div id={sectionsId} className="mt-4 border-t border-slate-200 pt-4">
          <HelpSections entry={entry} glossary={glossary} level={4} />
        </div>
      )}
    </article>
  );
}

export default HelpCard;
