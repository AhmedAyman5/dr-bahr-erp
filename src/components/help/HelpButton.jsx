// The "?" next to a page title (PageHeader renders it on every page): shown ONLY when the current page has a help
// entry (help/registry.js getHelpPage, the same path matching as the permissions). A click opens HelpModal, which
// downloads the group's text the first time. Closing gives the focus back to this button. Hidden in print.
import { useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { CircleHelp } from "lucide-react";
import Button from "../ui/Button";
import { getHelpPage } from "../../help/registry.js";
import HelpModal from "./HelpModal";

const LABEL = "شرح الصفحة دي";

function HelpButton() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef(null);
  const page = getHelpPage(pathname);
  if (!page) return null;

  function close() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  return (
    <>
      {/* The color is on the icon: the ghost variant already sets the button's text color. tone="plain": not a row
          action (no round tint). slate-500: ≥ 3:1 on the page gradient of every theme. */}
      <Button
        ref={buttonRef}
        variant="ghost"
        size="icon"
        tone="plain"
        className="group print:hidden"
        title={LABEL}
        aria-label={LABEL}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <CircleHelp size={20} aria-hidden="true" className="text-slate-500 transition-colors group-hover:text-primary-hover" />
      </Button>
      {open && <HelpModal page={page} onClose={close} />}
    </>
  );
}

export default HelpButton;
