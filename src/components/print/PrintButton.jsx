// "طباعة" of a document's details header (beside DocumentActions), for every status: window.print() prints the
// page's PrintDocument / PrintVoucher (the screen content is print:hidden). The same browser dialog saves a PDF.
// disabled while the page has no document (loading / error / not found). Hidden in print.
// Usage: <PrintButton disabled={!ready} />   ·   label = another button text (the payroll: «طباعة مفردات المرتب»)
import { Printer } from "lucide-react";
import Button from "../ui/Button";

function PrintButton({ disabled = false, label = "طباعة" }) {
  return (
    <Button
      variant="secondary"
      onClick={() => window.print()}
      disabled={disabled}
      title="طباعة أو حفظ PDF"
      className="print:hidden"
    >
      <Printer size={16} />
      {label}
    </Button>
  );
}

export default PrintButton;
