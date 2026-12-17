// The buttons of an advance's details page, from its state machine (hr.txt D, FRONTEND_WEEK11_READ_FIRST PART 2):
//   DRAFT      تعديل · صرف السلفة · مسح          (payroll.create · payroll.post · payroll.create)
//   POSTED     إلغاء السلفة                       (payroll.cancel; disabled once a payroll took an installment)
//   CANCELLED  (nothing; "عرض القيود" is DocumentEntriesButton)
// A plain function: the page passes what the buttons do. → the `actions` of components/documents/DocumentActions.
import { HandCoins, Pencil, Trash2, XCircle } from "lucide-react";
import { formatNumber } from "../../utils/format";
import { ADVANCE_TEXTS } from "./advanceHelpers";

// handlers = { onPost(), onCancel(), onDelete() }
export function getAdvanceActions(advance, { onPost, onCancel, onDelete }) {
  const employee = advance.employee?.fullName ?? "-";
  const edit = {
    key: "edit",
    permission: "payroll.create",
    label: "تعديل",
    icon: Pencil,
    variant: "secondary",
    to: `/employee-advances/${advance.id}/edit`,
  };
  const post = {
    key: "post",
    permission: "payroll.post",
    label: "صرف السلفة",
    icon: HandCoins,
    variant: "primary",
    onClick: onPost,
    confirm: {
      title: "صرف السلفة",
      message: `هيتصرف ${formatNumber(Number(advance.amount))} من ${advance.cashAccount?.name ?? "-"} ل${employee}. بعد الصرف السلفة ماتتعدلش ولا تتمسح: تتلغي بس.`,
      confirmLabel: "صرف السلفة",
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
      title: "مسح السلفة",
      message: `هتمسح السلفة ${advance.code} بتاعة ${employee}؟ رقمها مش هيتستخدم تاني.`,
      confirmLabel: "مسح السلفة",
    },
  };
  const deducted = Number(advance.deducted) > 0;
  const cancel = {
    key: "cancel",
    permission: "payroll.cancel",
    label: "إلغاء السلفة",
    icon: XCircle,
    variant: "danger-ghost",
    onClick: onCancel,
    disabled: deducted,
    title: deducted ? ADVANCE_TEXTS.installmentsTaken : undefined,
    confirm: {
      title: "إلغاء السلفة",
      message: `قيد السلفة هيتعكس بنفس التاريخ: ${formatNumber(Number(advance.amount))} يرجعوا ${advance.cashAccount?.name ?? "الخزنة"}، ورصيد ${employee} يقل بنفس المبلغ.`,
      confirmLabel: "إلغاء السلفة",
      cancelLabel: "رجوع",
    },
  };

  if (advance.status === "DRAFT") return [edit, post, remove];
  if (advance.status === "POSTED") return [cancel];
  return [];
}
