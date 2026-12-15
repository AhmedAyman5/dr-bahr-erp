// The last small line of every printed page set (documents: PrintDocument, vouchers: PrintVoucher, reports:
// components/reports/ReportFrame ReportBody + TrialBalance): who made the program and how to reach them. Print only
// (hidden on screen); gray, small, centered; the phone number left to right.
// Usage: <PrintCredit />
export const PRINT_CREDIT_TEXT = "تم إنشاء هذا المستند ببرنامج AXON لإدارة الموارد";
export const PRINT_CREDIT_PHONE = "+20 155 203 1617";

function PrintCredit() {
  return (
    // 8pt: a fixed print size (paper), not a screen size that follows «حجم الخط».
    <p className="mt-4 hidden break-inside-avoid text-center text-[8pt] text-slate-400 print:block" data-print-credit>
      {PRINT_CREDIT_TEXT} · للتواصل: <bdi dir="ltr">{PRINT_CREDIT_PHONE}</bdi>
    </p>
  );
}

export default PrintCredit;
