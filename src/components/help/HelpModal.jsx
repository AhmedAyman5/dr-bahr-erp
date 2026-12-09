// The help of the current page ("?" next to its title, components/help/HelpButton): a wide Modal whose body scrolls.
// The text of the page's Sidebar group is downloaded on the first open (help/registry.js loadHelpGroup: its own lazy
// file + the glossary): a small LoadingState meanwhile; a failure → "تعذر تحميل الشرح، حاول تاني" + retry.
// Then: "شرح: <title>", the one-line summary in a soft blue box, and the 7 sections (HelpSections).
// Footer: "كل الشروحات" (→ /help, closes) + "قفل". X / Escape / قفل close (the button gets the focus back).
// Usage: {open && <HelpModal page={getHelpPage(pathname)} onClose={close} />}
import { useEffect, useRef } from "react";
import { BookOpen } from "lucide-react";
import Button from "../ui/Button";
import ErrorState from "../ui/ErrorState";
import LoadingState from "../ui/LoadingState";
import Modal from "../ui/Modal";
import useLoadData from "../../hooks/useLoadData";
import { loadHelpGroup } from "../../help/registry.js";
import HelpSections from "./HelpSections";

const LOAD_ERROR = "تعذر تحميل الشرح، حاول تاني";

function HelpModal({ page, onClose }) {
  const { data, loading, error, reload } = useLoadData(() => loadHelpGroup(page.group), [page.group], {
    errorMessage: () => LOAD_ERROR,
  });
  const entry = data?.entries[page.id];
  // The focus moves into the text, so the arrow keys / Page Down scroll it at once.
  const bodyRef = useRef(null);
  useEffect(() => {
    bodyRef.current?.focus({ preventScroll: true });
  }, []);

  function renderBody() {
    if (loading) return <LoadingState message="جارٍ تحميل الشرح..." />;
    if (error || !entry) return <ErrorState message={LOAD_ERROR} onRetry={reload} />;
    return (
      <>
        <p className="mb-5 rounded-lg bg-primary-soft px-4 py-3 text-base font-semibold text-slate-900">{entry.oneLine}</p>
        <HelpSections entry={entry} glossary={data.glossary} onLinkClick={onClose} />
      </>
    );
  }

  return (
    <Modal
      open
      title={entry ? `شرح: ${entry.title}` : "شرح الصفحة"}
      size="lg"
      onClose={onClose}
      cancelLabel="قفل"
      footer={
        <Button to="/help" variant="ghost" onClick={onClose}>
          <BookOpen size={16} />
          كل الشروحات
        </Button>
      }
    >
      <div ref={bodyRef} tabIndex={-1} className="outline-none">
        {renderBody()}
      </div>
    </Modal>
  );
}

export default HelpModal;
