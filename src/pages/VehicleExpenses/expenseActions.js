// The buttons of a vehicle expense's details page, from its state machine (week7flow §6.2):
//   DRAFT      تعديل · ترحيل · حذف
//   POSTED     إلغاء المصروف   (the entry is reversed with the same date; the odometer stays)
//   CANCELLED  (nothing; «عرض القيود» is DocumentEntriesButton)
// Each carries its permission key (DocumentActions hides it without it). → the `actions` of DocumentActions.
import { Pencil, Send, Trash2, XCircle } from "lucide-react";
import { formatMoney } from "../../utils/format";
import { VEHICLE_EXPENSE_TYPES, getLabel } from "../../utils/labels";

// "650.00 من «الخزنة الرئيسية»" / "450.00 آجل على «ورشة الأمانة» (رصيده بيزيد)".
function paymentText(expense) {
  const amount = formatMoney(expense.amount);
  if (expense.supplier) return `${amount} آجل على «${expense.supplier.name}» ورصيده بيزيد بنفس المبلغ`;
  return `${amount} بيخرج من «${expense.cashAccount?.name ?? "-"}»`;
}

// handlers = { onPost(), onCancel(), onDelete() }
export function getExpenseActions(expense, { onPost, onCancel, onDelete }) {
  const type = getLabel(VEHICLE_EXPENSE_TYPES, expense.type);
  const edit = {
    key: "edit",
    permission: "vehicle-expenses.create",
    label: "تعديل",
    icon: Pencil,
    variant: "secondary",
    to: `/vehicle-expenses/${expense.id}/edit`,
  };
  const post = {
    key: "post",
    permission: "vehicle-expenses.post",
    label: "ترحيل",
    icon: Send,
    variant: "primary",
    onClick: onPost,
    confirm: {
      title: "ترحيل المصروف",
      message: `مصروف «${type}» للعربية ${expense.vehicle?.plateNumber ?? ""}: ${paymentText(expense)}. ${
        expense.odometer !== null ? "وعداد العربية بيتحدّث لو القراية أكبر. " : ""
      }بعد الترحيل لا يمكن تعديل المصروف أو حذفه، يمكن إلغاؤه فقط.`,
      confirmLabel: "ترحيل المصروف",
      confirmVariant: "primary",
    },
  };
  const remove = {
    key: "delete",
    permission: "vehicle-expenses.create",
    label: "حذف",
    icon: Trash2,
    variant: "danger-ghost",
    onClick: onDelete,
    confirm: {
      title: "حذف المصروف",
      message: `هل أنت متأكد من حذف المصروف ${expense.code}؟ لن يُعاد استخدام رقمه.`,
      confirmLabel: "حذف المصروف",
    },
  };
  const cancel = {
    key: "cancel",
    permission: "vehicle-expenses.cancel",
    label: "إلغاء المصروف",
    icon: XCircle,
    variant: "danger-ghost",
    onClick: onCancel,
    confirm: {
      title: "إلغاء المصروف",
      message: "سيتم إلغاء المصروف وعكس قيده بنفس التاريخ. عداد العربية مش بيرجع.",
      confirmLabel: "إلغاء المصروف",
      cancelLabel: "رجوع",
    },
  };

  if (expense.status === "DRAFT") return [edit, post, remove];
  if (expense.status === "POSTED") return [cancel];
  return [];
}
