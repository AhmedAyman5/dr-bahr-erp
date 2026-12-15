// The printed A4 sheet of a TRADE document (quotation / invoice / return), rendered by its details page next to the
// screen content (which is print:hidden) and printed with window.print() (PrintButton). Built from the SAME loaded
// document: every amount is the server's string (formatMoney / formatMoney4), nothing is recomputed. Never a cost,
// profit, stock or balance. The texts per document kind come from utils/documentPrint.js.
//
// Usage: <PrintDocument {...getSalesInvoicePrint(invoice, { party: customer })} />
// Props (texts are plain strings):
//   title, subtitle?, disclaimer? (bold, under the title: "عرض سعر — ليس فاتورة ضريبية"), code, date (an API day),
//   extraInfo [{ label, value }], party { label: "العميل" | "المورد", name, code, phone?, address?, taxNumber? },
//   lines (the server's lines), priceKey ("unitPrice" | "unitCost": the purchase price — without cost.view the
//   server leaves unitCost out → no السعر column; checked here with canViewCost, like StockHint), totals { subTotal,
//   discountValue, discountPercent, taxValue, taxPercent, taxes, netTotal }, discountLabel ("خصم الفاتورة"), extraTotals [{ label, value }] (paid / remaining,
//   refund), currency { name, symbol, code } (null → no symbol / unit), notes, footer (a fixed text),
//   companyFooter (true → the settings' invoiceFooter), stamp ("مسودة — غير معتمدة" | "ملغاة" | null).
// Week 9 (FRONTEND_WEEK9_READ_FIRST 0.15): a «الضريبة %» column per line (lines[].taxPercent, 0 → «معفي»), the row
// «الضريبة (14%)» / «الضريبة (متعددة)» (a null header rate) and under the totals the table of `taxes` (one row per
// rate: «النسبة» | «الخاضع للضريبة» | «قيمة الضريبة»). Never computed here: the answer's taxes / taxValue.
// Week 10 (purchase invoice only): landed { total, symbol } (utils/documentPrint.js hasLandedCost) → 2 more columns
// «نصيب المصاريف» (line landedCost) / «التكلفة الواصلة للقطعة» (line landedUnitCost, null → empty) + a separate
// «مصاريف الشراء» box under the totals (NOT part of the total). Shown only with cost.view (a copy may go to the supplier).
import useCompanySettings from "../../hooks/useCompanySettings";
import useSessionUser from "../../hooks/useSessionUser";
import { amountInWords } from "../../utils/amountInWords";
import { dayToText } from "../../utils/dates";
import { formatMoney4, formatNumber, formatQuantity } from "../../utils/format";
import { TAXES_HEADERS, headerRateText, lineRateText, taxesRowRate } from "../../utils/taxRates";
import { canViewCost } from "../../utils/permissions";
import { LANDED_TEXTS } from "../../utils/documentPrint";
import CompanyPrintBlock from "./CompanyPrintBlock";
import PrintCredit from "./PrintCredit";
import { PrintMoney, PrintSheet, PrintStamp, PrintedBy } from "./PrintParts";

const CELL = "border border-slate-300 px-2 py-1.5";

// A line's own discount as on screen: "10%" or the amount; empty when none.
function lineDiscount(line) {
  if (line.discountPercent !== null && line.discountPercent !== undefined) return `${formatNumber(line.discountPercent)}%`;
  if (line.discountValue !== null && line.discountValue !== undefined) return formatMoney4(line.discountValue);
  return "";
}

function InfoRow({ label, children }) {
  return (
    <div className="flex gap-2 py-0.5">
      <span className="shrink-0 text-slate-600">{label}:</span>
      <span className="font-medium">{children}</span>
    </div>
  );
}

function PartyBox({ party }) {
  if (!party) return null;
  return (
    <div className="rounded-lg border border-slate-300 p-3 text-sm">
      <InfoRow label={party.label}>
        {party.name || "-"}
        {party.code && (
          <span className="ms-2 text-xs font-normal text-slate-500">
            <bdi dir="ltr">{party.code}</bdi>
          </span>
        )}
      </InfoRow>
      {party.phone && (
        <InfoRow label="الهاتف">
          <bdi dir="ltr">{party.phone}</bdi>
        </InfoRow>
      )}
      {party.address && <InfoRow label="العنوان">{party.address}</InfoRow>}
      {party.taxNumber && (
        <InfoRow label="الرقم الضريبي">
          <bdi dir="ltr">{party.taxNumber}</bdi>
        </InfoRow>
      )}
    </div>
  );
}

function LinesTable({ lines, priceKey, hidePrice, showLanded }) {
  return (
    <table className="mt-4 w-full border-collapse text-sm">
      <thead className="bg-slate-100">
        <tr>
          <th className={`${CELL} w-8 text-center`}>م</th>
          <th className={`${CELL} text-start`}>الصنف</th>
          <th className={`${CELL} text-start`}>الوحدة</th>
          <th className={`${CELL} text-center`}>الكمية</th>
          {!hidePrice && <th className={`${CELL} text-center`}>السعر</th>}
          <th className={`${CELL} text-center`}>الخصم</th>
          <th className={`${CELL} text-center`}>الضريبة %</th>
          <th className={`${CELL} text-center`}>الإجمالي</th>
          {showLanded && <th className={`${CELL} text-center`}>{LANDED_TEXTS.share}</th>}
          {showLanded && <th className={`${CELL} text-center`}>{LANDED_TEXTS.unitCost}</th>}
        </tr>
      </thead>
      <tbody>
        {lines.map((line, index) => (
          <tr key={line.id ?? index}>
            <td className={`${CELL} text-center`}>{index + 1}</td>
            <td className={CELL}>
              <span className="block">{line.product?.name ?? "-"}</span>
              {line.product?.code && (
                <bdi dir="ltr" className="block text-xs text-slate-500">
                  {line.product.code}
                </bdi>
              )}
            </td>
            <td className={CELL}>{line.itemUnit?.name ?? "-"}</td>
            <td className={`${CELL} text-center`}>
              <bdi dir="ltr">{formatQuantity(line.quantity)}</bdi>
            </td>
            {!hidePrice && (
              <td className={`${CELL} text-center`}>
                <bdi dir="ltr">{formatMoney4(line[priceKey])}</bdi>
              </td>
            )}
            <td className={`${CELL} text-center`}>
              <bdi dir="ltr">{lineDiscount(line)}</bdi>
            </td>
            <td className={`${CELL} text-center`}>
              <bdi>{lineRateText(line.taxPercent)}</bdi>
            </td>
            <td className={`${CELL} text-center font-medium`}>
              <bdi dir="ltr">{formatMoney4(line.lineTotal)}</bdi>
            </td>
            {showLanded && (
              <td className={`${CELL} text-center`}>
                <bdi dir="ltr">{formatMoney4(line.landedCost)}</bdi>
              </td>
            )}
            {showLanded && (
              <td className={`${CELL} text-center`}>
                <bdi dir="ltr">{line.landedUnitCost === null ? "" : formatMoney4(line.landedUnitCost)}</bdi>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// The taxes table under the totals: the answer's rows (one per rate), never computed here.
function TaxesTable({ taxes, symbol }) {
  return (
    <table className="mt-2 w-full border-collapse text-xs" aria-label="الضريبة حسب النسبة">
      <thead className="bg-slate-100">
        <tr>
          {TAXES_HEADERS.map((header) => (
            <th key={header} className={`${CELL} text-center`}>
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {taxes.map((row) => (
          <tr key={row.taxPercent}>
            <td className={`${CELL} text-center`}>
              <bdi>{taxesRowRate(row.taxPercent)}</bdi>
            </td>
            <td className={`${CELL} text-center`}>
              <PrintMoney value={row.taxableAmount} symbol={symbol} />
            </td>
            <td className={`${CELL} text-center`}>
              <PrintMoney value={row.taxValue} symbol={symbol} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function TotalRow({ label, value, symbol, strong = false }) {
  return (
    <div
      className={`flex items-center justify-between gap-4 px-3 py-1.5 ${
        strong ? "border-y-2 border-slate-800 text-base font-bold" : "text-sm"
      }`}
    >
      <span>{label}</span>
      <PrintMoney value={value} symbol={symbol} />
    </div>
  );
}

function PrintDocument({
  title,
  subtitle,
  disclaimer,
  code,
  date,
  extraInfo = [],
  party,
  lines = [],
  priceKey = "unitPrice",
  totals,
  discountLabel = "الخصم",
  extraTotals = [],
  currency,
  notes,
  footer,
  companyFooter = false,
  stamp,
  landed = null,
}) {
  const company = useCompanySettings();
  const showCost = canViewCost(useSessionUser());
  const hidePrice = priceKey === "unitCost" && !showCost;
  const showLanded = Boolean(landed) && showCost;
  const symbol = currency?.symbol || currency?.code || "";
  const words = amountInWords(totals.netTotal, currency);
  const footerText = companyFooter ? company?.invoiceFooter : footer;
  const percent = (value) => `${formatNumber(value ?? 0)}%`;

  return (
    <PrintSheet label={title} printTitle={`${title} ${code}`}>
      <CompanyPrintBlock />
      <PrintStamp text={stamp} />
      <hr className="border-slate-400" />

      <div className="mt-3 text-center">
        <h2 className="text-2xl font-bold">{title}</h2>
        {disclaimer && <p className="mt-1 text-base font-bold">{disclaimer}</p>}
        {subtitle && <p className="mt-1 text-sm text-slate-700">{subtitle}</p>}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-slate-300 p-3 text-sm">
          <InfoRow label="رقم المستند">
            <bdi dir="ltr">{code}</bdi>
          </InfoRow>
          <InfoRow label="التاريخ">
            <bdi dir="ltr">{dayToText(date) || "-"}</bdi>
          </InfoRow>
          {extraInfo.map((item) => (
            <InfoRow key={item.label} label={item.label}>
              {/* <bdi> (dir auto): a code / date reads left to right, an Arabic value right to left. */}
              <bdi>{item.value}</bdi>
            </InfoRow>
          ))}
        </div>
        <PartyBox party={party} />
      </div>

      <LinesTable lines={lines} priceKey={priceKey} hidePrice={hidePrice} showLanded={showLanded} />

      <div className="mt-4 flex break-inside-avoid justify-end">
        <div className="w-72">
          <div className="rounded-lg border border-slate-300 py-1">
            <TotalRow label="الإجمالي قبل الخصم" value={totals.subTotal} symbol={symbol} />
            {Number(totals.discountValue) !== 0 && (
              <TotalRow
                label={Number(totals.discountPercent) > 0 ? `${discountLabel} (${percent(totals.discountPercent)})` : discountLabel}
                value={totals.discountValue}
                symbol={symbol}
              />
            )}
            <TotalRow label={`الضريبة (${headerRateText(totals.taxPercent)})`} value={totals.taxValue} symbol={symbol} />
            <TotalRow label="الإجمالي النهائي" value={totals.netTotal} symbol={symbol} strong />
            {extraTotals.map((row) => (
              <TotalRow key={row.label} label={row.label} value={row.value} symbol={symbol} />
            ))}
          </div>
          {totals.taxes?.length > 0 && <TaxesTable taxes={totals.taxes} symbol={symbol} />}
          {showLanded && (
            <div className="mt-2 rounded-lg border border-slate-300 py-1">
              <TotalRow label={LANDED_TEXTS.total} value={landed.total} symbol={landed.symbol} />
              <p className="px-3 text-xs text-slate-600">{LANDED_TEXTS.notOwed}</p>
            </div>
          )}
        </div>
      </div>

      {words && (
        <p className="mt-3 break-inside-avoid rounded-lg bg-slate-100 px-3 py-2 text-sm">
          <span className="font-bold">المبلغ بالحروف: </span>
          {words}
        </p>
      )}
      {notes && (
        <p className="mt-3 break-inside-avoid whitespace-pre-line text-sm">
          <span className="font-bold">ملاحظات: </span>
          {notes}
        </p>
      )}
      {footerText && (
        <p className="mt-4 break-inside-avoid whitespace-pre-line text-center text-sm font-medium" data-print-footer>
          {footerText}
        </p>
      )}
      <PrintedBy />
      <PrintCredit />
    </PrintSheet>
  );
}

export default PrintDocument;
