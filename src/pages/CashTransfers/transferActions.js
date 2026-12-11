// The buttons of a cash transfer's details page, from its state machine (week8flow §6.1):
//   DRAFT      تعديل · ترحيل · حذف
//   POSTED     إلغاء التحويل   (the entry is reversed with the same date)
//   CANCELLED  (nothing; "عرض القيود" is DocumentEntriesButton)
// A plain function: the page passes what the buttons do. → the `actions` of components/documents/DocumentActions.
// Each action carries its permission key (FRONTEND_WEEK8_READ_FIRST PART 1 B 7); DocumentActions hides it without it.
import { Pencil, Send, Trash2, XCircle } from "lucide-react";
import { formatMoney } from "../../utils/format";

// "هيتخصم 505.00 من «بنك مصر» (المبلغ + رسوم بنكية 5.00) ويدخل 500.00 «الخزنة الرئيسية»."
function postText(transfer) {
  const from = transfer.fromAccount?.name ?? "-";
  const to = transfer.toAccount?.name ?? "-";
  const fee = Number(transfer.feeAmount);
  const outText = formatMoney(Number(transfer.amount) + fee);
  const feeText = fee > 0 ? ` (المبلغ + رسوم بنكية ${formatMoney(fee)} على «مصروفات بنكية»)` : "";
  return `هيتخصم ${outText} من «${from}»${feeText} ويدخل ${formatMoney(transfer.amount)} «${to}».`;
}

// handlers = { onPost(), onCancel(), onDelete() }
export function getTransferActions(transfer, { onPost, onCancel, onDelete }) {
  const edit = {
    key: "edit",
    permission: "cash-transfers.create",
    label: "تعديل",
    icon: Pencil,
    variant: "secondary",
    to: `/cash-transfers/${transfer.id}/edit`,
  };
  const post = {
    key: "post",
    permission: "cash-transfers.post",
    label: "ترحيل",
    icon: Send,
    variant: "primary",
    onClick: onPost,
    confirm: {
      title: "ترحيل التحويل",
      message: `${postText(transfer)} بعد الترحيل لا يمكن تعديل التحويل أو حذفه، يمكن إلغاؤه فقط.`,
      confirmLabel: "ترحيل التحويل",
      confirmVariant: "primary",
    },
  };
  const remove = {
    key: "delete",
    permission: "cash-transfers.create",
    label: "حذف",
    icon: Trash2,
    variant: "danger-ghost",
    onClick: onDelete,
    confirm: {
      title: "حذف التحويل",
      message: `هل أنت متأكد من حذف التحويل ${transfer.code}؟ لن يُعاد استخدام رقمه.`,
      confirmLabel: "حذف التحويل",
    },
  };
  const cancel = {
    key: "cancel",
    permission: "cash-transfers.cancel",
    label: "إلغاء التحويل",
    icon: XCircle,
    variant: "danger-ghost",
    onClick: onCancel,
    confirm: {
      title: "إلغاء التحويل",
      message: "سيتم إلغاء التحويل وعكس قيده بنفس التاريخ: الفلوس ترجع للحساب اللي خرجت منه، والرسوم كمان.",
      confirmLabel: "إلغاء التحويل",
      cancelLabel: "رجوع",
    },
  };

  if (transfer.status === "DRAFT") return [edit, post, remove];
  if (transfer.status === "POSTED") return [cancel];
  return [];
}
