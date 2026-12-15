// The printed A4 sheet of a receipt / payment voucher (سند قبض / سند صرف), rendered by VoucherDetails next to the
// screen content (print:hidden) and printed with window.print() (PrintButton). The amount is the server's string,
// in the base currency (vouchers have no other currency). Never a balance. The texts: utils/documentPrint.js.
//
// Usage: <PrintVoucher {...getVoucherPrint(voucher, type, currency)} />
// Props: title, code, date (an API day), partyLabel ("استلمنا من" | "صرفنا إلى"), partyName, partyCode, amount,
//   currency { name, symbol, code }, cashLabel ("في خزنة / بنك" | "من خزنة / بنك"), cashName, notes, reference,
//   branchName, stamp, signatures [right, left] (e.g. ["المحاسب", "المُسلِّم"]).
import { amountInWords } from "../../utils/amountInWords";
import { dayToText } from "../../utils/dates";
import CompanyPrintBlock from "./CompanyPrintBlock";
import PrintCredit from "./PrintCredit";
import { PrintMoney, PrintSheet, PrintStamp, PrintedBy } from "./PrintParts";

function Line({ label, children }) {
  return (
    <p className="py-1.5">
      <span className="text-slate-600">{label}: </span>
      <span className="font-medium">{children}</span>
    </p>
  );
}

function PrintVoucher({
  title,
  code,
  date,
  partyLabel,
  partyName,
  partyCode,
  amount,
  currency,
  cashLabel,
  cashName,
  notes,
  reference,
  branchName,
  stamp,
  signatures,
}) {
  const symbol = currency?.symbol || currency?.code || "";
  const words = amountInWords(amount, currency);

  return (
    <PrintSheet label={title} printTitle={`${title} ${code}`}>
      <CompanyPrintBlock />
      <PrintStamp text={stamp} />
      <hr className="border-slate-400" />

      <h2 className="mt-3 text-center text-2xl font-bold">{title}</h2>
      <div className="mt-3 flex justify-between text-sm">
        <p>
          <span className="text-slate-600">رقم السند: </span>
          <bdi dir="ltr" className="font-medium">
            {code}
          </bdi>
        </p>
        <p>
          <span className="text-slate-600">التاريخ: </span>
          <bdi dir="ltr" className="font-medium">
            {dayToText(date) || "-"}
          </bdi>
        </p>
      </div>

      <div className="mt-4 rounded-lg border-2 border-slate-400 p-4 text-base">
        <Line label={partyLabel}>
          {partyName || "-"}
          {partyCode && (
            <span className="ms-2 text-xs font-normal text-slate-500">
              <bdi dir="ltr">{partyCode}</bdi>
            </span>
          )}
        </Line>
        <div className="py-1.5">
          <span className="text-slate-600">مبلغ وقدره: </span>
          <PrintMoney value={amount} symbol={symbol} className="text-xl font-bold" />
          {words && <p className="mt-1 text-sm font-medium">(فقط {words} لا غير)</p>}
        </div>
        <Line label={cashLabel}>{cashName || "-"}</Line>
        <Line label="وذلك عن">
          <span className="whitespace-pre-line">{notes || "-"}</span>
        </Line>
        {reference && (
          <Line label="رقم الإيصال / التحويل">
            <bdi dir="ltr">{reference}</bdi>
          </Line>
        )}
        <Line label="الفرع">{branchName || "-"}</Line>
      </div>

      <div className="mt-12 grid break-inside-avoid grid-cols-2 gap-16 text-center text-sm">
        {signatures.map((label) => (
          <div key={label}>
            <p className="font-bold">{label}</p>
            <p className="mt-10 border-t border-dashed border-slate-500 pt-1 text-xs text-slate-500">التوقيع</p>
          </div>
        ))}
      </div>
      <PrintedBy />
      <PrintCredit />
    </PrintSheet>
  );
}

export default PrintVoucher;
