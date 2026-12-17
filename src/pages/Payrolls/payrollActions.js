// The buttons of a payroll's details page, from its state machine (payroll.txt B, week11flow §6):
//   DRAFT      احسب تاني · تعديل · صرف الرواتب · مسح   (payroll.create · payroll.create · payroll.post · payroll.create)
//   POSTED     إلغاء المسير                           (payroll.cancel)
//   CANCELLED  (nothing; "عرض القيود" is DocumentEntriesButton, the print is PrintButton)
// «صرف الرواتب» is enabled only with a pay date and a cash box, and no net below 0 (the server refuses it). It NEVER
// recalculates first: a "data changed" refusal is shown with its own «احسب تاني» (the user sees the new numbers).
// A plain function: the page passes what the buttons do. → the `actions` of components/documents/DocumentActions.
import { Banknote, Pencil, RefreshCw, Trash2, XCircle } from "lucide-react";
import { formatCount, formatMoney, formatMonth } from "../../utils/format";
import { PAYROLL_TEXTS, negativeLines, negativeText } from "./payrollHelpers";

// Why «صرف الرواتب» can't be pressed now ("" = it can).
function postBlockedReason(payroll) {
  if (!payroll.payDate && !payroll.cashAccountId) return "حدد تاريخ الصرف والخزنة أو البنك الأول: اضغط «تعديل»";
  if (!payroll.payDate) return `${PAYROLL_TEXTS.needPayDate} الأول: اضغط «تعديل»`;
  if (!payroll.cashAccountId) return `${PAYROLL_TEXTS.needCash} الأول: اضغط «تعديل»`;
  const negative = negativeLines(payroll);
  if (negative.length > 0) return negativeText(negative[0].employee?.fullName ?? "موظف");
  return "";
}

// handlers = { onRecalculate(), onEdit(), onPost(), onDelete(), onCancel() }
export function getPayrollActions(payroll, { onRecalculate, onEdit, onPost, onDelete, onCancel }) {
  const month = formatMonth(payroll.month);
  const branch = payroll.branch?.name ?? "-";
  const recalculate = {
    key: "recalculate",
    permission: "payroll.create",
    label: "احسب تاني",
    icon: RefreshCw,
    variant: "secondary",
    onClick: onRecalculate,
  };
  const edit = {
    key: "edit",
    permission: "payroll.create",
    label: "تعديل",
    icon: Pencil,
    variant: "secondary",
    onClick: onEdit,
  };
  const blocked = postBlockedReason(payroll);
  const post = {
    key: "post",
    permission: "payroll.post",
    label: "صرف الرواتب",
    icon: Banknote,
    variant: "primary",
    onClick: onPost,
    disabled: Boolean(blocked),
    title: blocked || undefined,
    confirm: {
      title: "صرف الرواتب",
      message: `هيتصرف ${formatMoney(payroll.netTotal)} من ${payroll.cashAccount?.name ?? "-"} لـ ${formatCount(payroll.employeesCount, "موظف", "موظفين")} عن شهر ${month}. الصرف بيقفل الشهر على الفرع.`,
      confirmLabel: "صرف الرواتب",
      confirmVariant: "primary",
    },
  };
  const remove = {
    key: "delete",
    permission: "payroll.create",
    label: "مسح",
    icon: Trash2,
    variant: "danger-ghost",
    onClick: onDelete,
    confirm: {
      title: "مسح المسير",
      message: `هتمسح مسير ${branch} عن شهر ${month} (${payroll.code})؟ رقمه مش هيتستخدم تاني، وتقدر تعمل مسير جديد لنفس الشهر.`,
      confirmLabel: "مسح المسير",
    },
  };
  const cancel = {
    key: "cancel",
    permission: "payroll.cancel",
    label: "إلغاء المسير",
    icon: XCircle,
    variant: "danger-ghost",
    onClick: onCancel,
    confirm: {
      title: "إلغاء المسير",
      message: "القيد هيتعكس، وأقساط السلف هترجع، والشهر هيتفتح تاني.",
      confirmLabel: "إلغاء المسير",
      cancelLabel: "رجوع",
    },
  };

  if (payroll.status === "DRAFT") return [recalculate, edit, post, remove];
  if (payroll.status === "POSTED") return [cancel];
  return [];
}
