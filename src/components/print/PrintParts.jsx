// Small pieces shared by the printed sheets (PrintDocument, PrintVoucher):
//   <PrintSheet label="فاتورة بيع" printTitle="فاتورة بيع SI-2026-000005">…</PrintSheet>
//                                                  the sheet: hidden on screen, shown only in print (the details page's
//                                                  screen content is print:hidden); printTitle = the PDF file name the
//                                                  browser offers (services/brand.js reads data-print-title)
//   <PrintStamp text="مسودة — غير معتمدة" />      a red bordered rotated label at the top (nothing when text is empty)
//   <PrintMoney value="974.7" symbol="ج.م" />      "974.70 ج.م" (the number ltr, the symbol after it)
//   <PrintedBy />                                   "طُبع في <now> بواسطة <username>" small gray at the bottom
import useSessionUser from "../../hooks/useSessionUser";
import { formatDateTime, formatMoney } from "../../utils/format";

export function PrintSheet({ label, printTitle, children }) {
  return (
    <article
      aria-label={label}
      className="relative hidden text-slate-900 print:block"
      data-print-sheet
      data-print-title={printTitle || label}
    >
      {children}
    </article>
  );
}

export function PrintStamp({ text }) {
  if (!text) return null;
  return (
    <div
      className="absolute end-0 top-16 -rotate-12 rounded-lg border-4 border-red-600 bg-white px-4 py-1 text-2xl font-bold text-red-600 opacity-90"
      data-print-stamp
    >
      {text}
    </div>
  );
}

export function PrintMoney({ value, symbol, className = "" }) {
  return (
    <span className={`whitespace-nowrap ${className}`}>
      <bdi dir="ltr">{formatMoney(value)}</bdi>
      {symbol && ` ${symbol}`}
    </span>
  );
}

export function PrintedBy() {
  const user = useSessionUser();
  return (
    <p className="mt-6 border-t border-slate-200 pt-2 text-xs text-slate-500">
      طُبع في {formatDateTime(new Date())} بواسطة <bdi dir="ltr">{user?.username}</bdi>
    </p>
  );
}
