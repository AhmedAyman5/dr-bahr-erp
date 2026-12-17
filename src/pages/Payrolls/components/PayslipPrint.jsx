// «مفردات المرتب» (PART 4 D + PART 5 C): the printed payslips of a payroll, ONE A4 page per line (break-after-page),
// hidden on screen (the details page's screen content is print:hidden) and printed with window.print() (PrintButton).
// Every amount is the SAVED one from GET /payrolls/:id, never computed again. The only sums are the 2 subtotals
// «إجمالي» of the earnings / deductions columns: they are not in the answer, PART 5 C says to add the printed
// numbers (in integer cents here, so they are exact).
// Each page: the company block (logo + name) · a stamp (DRAFT «مسودة», CANCELLED «ملغي») · الفرع · رقم المسير · تاريخ
// الصرف · the employee · الاستحقاقات | الخصومات · المستحق · التأمينات · each advance installment · الصافي (big) · the
// bonus / penalty reasons (only when `adjustments` was loaded: attendance.view) · «توقيع الموظف» · printed by · credit.
// Usage: <PayslipPrint payroll={payroll} adjustments={[…] | null} />
import CompanyPrintBlock from "../../../components/print/CompanyPrintBlock";
import PrintCredit from "../../../components/print/PrintCredit";
import { PrintMoney, PrintSheet, PrintStamp, PrintedBy } from "../../../components/print/PrintParts";
import { dayToText, toDay } from "../../../utils/dates";
import { formatMoney, formatMonth, formatNumber } from "../../../utils/format";
import { daysText, deductedDays, minutesText } from "../payrollHelpers";

const STAMPS = { DRAFT: "مسودة", CANCELLED: "ملغي" };

const toCents = (value) => Math.round(Number(value) * 100);

// One row of a column: the label (+ a small detail) and the amount.
function Row({ label, detail, value, strong = false }) {
  return (
    <tr className={strong ? "border-t-2 border-slate-400 font-bold" : ""}>
      <td className="py-1.5">
        {label}
        {detail && <span className="ms-1 text-xs text-slate-600">({detail})</span>}
      </td>
      <td className="py-1.5 text-end">
        <PrintMoney value={value} />
      </td>
    </tr>
  );
}

function Column({ title, rows, total }) {
  return (
    <div>
      <h3 className="mb-1 border-b border-slate-400 pb-1 font-bold">{title}</h3>
      <table className="w-full text-sm">
        <tbody>
          {rows.map((row) => (
            <Row key={row.label} {...row} />
          ))}
          <Row label="إجمالي" value={total} strong />
        </tbody>
      </table>
    </div>
  );
}

// "مكافأة جرد (200.00)" / "تأخير متكرر (1 يوم)": an adjustment as entered.
function adjustmentText(item) {
  const value = item.days !== null && item.days !== undefined ? daysText(item.days) : formatMoney(item.amount);
  return `${item.reason} (${value})`;
}

function Payslip({ payroll, line, adjustments }) {
  const earnings = [
    { label: "الأساسي", value: line.basicSalary },
    { label: "البدل", value: line.allowance },
    { label: "إضافي", detail: minutesText(line.overtimeMinutes), value: line.overtimeAmount },
    { label: "مكافآت", value: line.bonuses },
  ];
  const deductions = [
    { label: "غياب", detail: `${daysText(deductedDays(line))} × ${formatNumber(line.dayRate)}`, value: line.absenceDeduction },
    { label: "تأخير", detail: minutesText(line.lateMinutes), value: line.lateDeduction },
    { label: "جزاءات", value: line.penalties },
  ];
  const sum = (rows) => rows.reduce((total, row) => total + toCents(row.value), 0) / 100;
  const own = adjustments?.filter((item) => item.employeeId === line.employeeId) ?? [];
  const bonuses = own.filter((item) => item.type === "BONUS").map(adjustmentText);
  const penalties = own.filter((item) => item.type === "PENALTY").map(adjustmentText);

  return (
    <section className="relative break-after-page last:break-after-auto" data-payslip>
      <CompanyPrintBlock />
      <PrintStamp text={STAMPS[payroll.status]} />
      <hr className="border-slate-400" />

      <h2 className="mt-3 text-center text-2xl font-bold">مفردات مرتب شهر {formatMonth(payroll.month)}</h2>
      <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
        <p>
          <span className="text-slate-600">الفرع: </span>
          <span className="font-medium">{payroll.branch?.name ?? "-"}</span>
        </p>
        <p className="text-center">
          <span className="text-slate-600">رقم المسير: </span>
          <bdi dir="ltr" className="font-medium">
            {payroll.code}
          </bdi>
        </p>
        <p className="text-end">
          <span className="text-slate-600">تاريخ الصرف: </span>
          <bdi dir="ltr" className="font-medium">
            {payroll.payDate ? dayToText(toDay(payroll.payDate)) : "-"}
          </bdi>
        </p>
      </div>
      <p className="mt-3 rounded-lg border-2 border-slate-400 px-4 py-2 text-base">
        <span className="text-slate-600">الموظف: </span>
        <span className="font-bold">{line.employee?.fullName ?? "-"}</span>
        <bdi dir="ltr" className="ms-2 text-xs text-slate-500">
          {line.employee?.code}
        </bdi>
      </p>

      <div className="mt-4 grid grid-cols-2 gap-8">
        <Column title="الاستحقاقات" rows={earnings} total={sum(earnings)} />
        <Column title="الخصومات" rows={deductions} total={sum(deductions)} />
      </div>

      <table className="mt-4 w-full text-sm">
        <tbody>
          <Row label="المستحق" value={line.earned} strong />
          <Row label="التأمينات" value={line.insuranceDeduction} />
          {line.advanceDeductions?.length > 0 ? (
            line.advanceDeductions.map((item) => (
              <Row key={item.advanceId} label={`قسط سلفة ${item.advance?.code ?? ""}`} value={item.amount} />
            ))
          ) : (
            <Row label="أقساط السلف" value={line.advanceDeduction} />
          )}
        </tbody>
      </table>
      <div className="mt-3 flex items-center justify-between rounded-lg border-2 border-slate-500 px-4 py-3">
        <span className="text-lg font-bold">الصافي</span>
        <PrintMoney value={line.netSalary} className="text-2xl font-bold" />
      </div>

      {(bonuses.length > 0 || penalties.length > 0) && (
        <div className="mt-3 text-xs text-slate-700">
          {bonuses.length > 0 && <p>المكافآت: {bonuses.join("، ")}</p>}
          {penalties.length > 0 && <p>الجزاءات: {penalties.join("، ")}</p>}
        </div>
      )}

      <div className="mt-12 w-56 break-inside-avoid text-center text-sm">
        <p className="font-bold">توقيع الموظف</p>
        <p className="mt-10 border-t border-dashed border-slate-500 pt-1 text-xs text-slate-500">التوقيع</p>
      </div>
      <PrintedBy />
      <PrintCredit />
    </section>
  );
}

function PayslipPrint({ payroll, adjustments }) {
  const title = `مفردات مرتب ${formatMonth(payroll.month)} ${payroll.branch?.name ?? ""}`.trim();
  return (
    <PrintSheet label="مفردات المرتب" printTitle={title}>
      {payroll.lines.map((line) => (
        <Payslip key={line.id} payroll={payroll} line={line} adjustments={adjustments} />
      ))}
    </PrintSheet>
  );
}

export default PayslipPrint;
