// The top of a printed report (Week 6, decision 15: printing is done in the browser). Hidden on screen
// (`hidden print:block`): the company block (logo + name + contacts + tax number: components/print/CompanyPrintBlock,
// the settings read once per page load; a failure → no company block), the report title, the active filters
// (`lines`) and "طُبع في <now> بواسطة <session username>". data-print-title = the PDF file name the browser offers
// while printing ("<title> <today>", like the Excel file: services/brand.js).
// Usage: <PrintHeader title="تقرير قيمة المخزون" lines={["الفرع: كل الفروع", "المخزن: مخزن العبور"]} />
import CompanyPrintBlock from "../print/CompanyPrintBlock";
import useSessionUser from "../../hooks/useSessionUser";
import { todayDay } from "../../utils/dates";
import { formatDateTime } from "../../utils/format";

function PrintHeader({ title, lines = [] }) {
  const user = useSessionUser();

  return (
    <div
      className="mb-4 hidden border-b border-slate-300 pb-3 print:block"
      data-print-header
      data-print-title={`${title} ${todayDay()}`}
    >
      <CompanyPrintBlock />
      <p className="text-xl font-bold text-slate-900">{title}</p>
      {lines.length > 0 && <p className="mt-1 text-sm text-slate-700">{lines.join(" · ")}</p>}
      <p className="mt-1 text-xs text-slate-500">
        طُبع في {formatDateTime(new Date())} بواسطة <bdi dir="ltr">{user?.username}</bdi>
      </p>
    </div>
  );
}

export default PrintHeader;
