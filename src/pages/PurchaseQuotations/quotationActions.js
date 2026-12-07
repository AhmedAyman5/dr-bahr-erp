// The buttons of a quotation's details page, from its state machine (week2flow §6.1):
//   DRAFT     تعديل · إرسال · حذف          SENT      تعديل · قبول · رفض · حذف
//   ACCEPTED  تحويل لفاتورة · حذف          REJECTED  حذف          CONVERTED  (nothing)
// A plain function: the page passes what the buttons do. → the `actions` of components/documents/DocumentActions.
// Week 5: each action carries its permission key(s) (week5flow §6.6); DocumentActions hides it without them.
import { Check, FileOutput, Pencil, Send, Trash2, X } from "lucide-react";

// handlers = { onChangeStatus(status, successMessage), onDelete(), onConvert() }
export function getQuotationActions(quotation, { onChangeStatus, onDelete, onConvert }) {
  const edit = {
    key: "edit",
    permission: "purchase-quotations.create",
    label: "تعديل",
    icon: Pencil,
    variant: "secondary",
    to: `/purchase-quotations/${quotation.id}/edit`,
  };
  const remove = {
    key: "delete",
    permission: "purchase-quotations.create",
    label: "حذف",
    icon: Trash2,
    variant: "danger-ghost",
    onClick: onDelete,
    confirm: {
      title: "حذف عرض السعر",
      message: `هل أنت متأكد من حذف عرض السعر ${quotation.code}؟`,
      confirmLabel: "حذف العرض",
    },
  };
  const send = {
    key: "send",
    permission: "purchase-quotations.create",
    label: "إرسال",
    icon: Send,
    variant: "primary",
    onClick: () => onChangeStatus("SENT", "تم إرسال العرض"),
    confirm: {
      title: "إرسال العرض",
      message: "سيتم تغيير حالة العرض إلى «مُرسل» (أُرسل للمورد). يظل العرض قابلًا للتعديل، ولا يمكن إعادته إلى مسودة.",
      confirmLabel: "إرسال العرض",
      confirmVariant: "primary",
    },
  };
  const accept = {
    key: "accept",
    permission: "purchase-quotations.create",
    label: "قبول",
    icon: Check,
    variant: "primary",
    onClick: () => onChangeStatus("ACCEPTED", "تم قبول العرض"),
    confirm: {
      title: "قبول العرض",
      message: "بعد القبول لا يمكن تعديل العرض، ويمكن تحويله إلى فاتورة شراء.",
      confirmLabel: "قبول العرض",
      confirmVariant: "primary",
    },
  };
  const reject = {
    key: "reject",
    permission: "purchase-quotations.create",
    label: "رفض",
    icon: X,
    variant: "danger-ghost",
    onClick: () => onChangeStatus("REJECTED", "تم رفض العرض"),
    confirm: {
      title: "رفض العرض",
      message: "بعد الرفض لا يمكن تعديل العرض أو قبوله أو تحويله، ويمكن حذفه فقط.",
      confirmLabel: "رفض العرض",
    },
  };
  // No confirm: it opens ConvertToInvoiceModal (the payment type + the invoice date are chosen there).
  const convert = {
    key: "convert",
    permissions: ["purchase-quotations.create", "purchase-invoices.create"],
    label: "تحويل لفاتورة",
    icon: FileOutput,
    variant: "primary",
    onClick: onConvert,
  };
  const byStatus = {
    DRAFT: [edit, send, remove],
    SENT: [edit, accept, reject, remove],
    ACCEPTED: [convert, remove],
    REJECTED: [remove],
    CONVERTED: [],
  };
  return byStatus[quotation.status] ?? [];
}
