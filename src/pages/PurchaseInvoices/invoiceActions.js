// The buttons of an invoice's details page, from its state machine (week2flow §6.2):
//   DRAFT      تعديل · ترحيل · حذف       POSTED  عمل مرتجع · إلغاء الفاتورة (not while a POSTED return exists)
//   CANCELLED  (nothing)
// A plain function: the page passes what the buttons do. → the `actions` of components/documents/DocumentActions.
// Week 5: each action carries its permission key(s) (week5flow §6.6); DocumentActions hides it without them.
import { Pencil, Send, Trash2, Undo2, XCircle } from "lucide-react";

const RETURN_BLOCKS_CANCEL = "عليها مرتجع مُرحّل، ألغِ المرتجع أولًا";

// missingExpiryText: "" or why ترحيل is disabled (lines without a required expiry date).
// handlers = { onPost(), onCancel(), onDelete() }
export function getInvoiceActions(invoice, missingExpiryText, { onPost, onCancel, onDelete }) {
  const warehouse = invoice.warehouse?.name ?? "المخزن";
  const edit = {
    key: "edit",
    permission: "purchase-invoices.create",
    label: "تعديل",
    icon: Pencil,
    variant: "secondary",
    to: `/purchase-invoices/${invoice.id}/edit`,
  };
  const post = {
    key: "post",
    permission: "purchase-invoices.post",
    label: "ترحيل",
    icon: Send,
    variant: "primary",
    onClick: onPost,
    disabled: Boolean(missingExpiryText),
    title: missingExpiryText,
    confirm: {
      title: "ترحيل الفاتورة",
      message: `سيتم إضافة كميات البنود إلى «${warehouse}» وتحديث متوسط التكلفة. بعد الترحيل لا يمكن تعديل الفاتورة أو حذفها، ويمكن إلغاؤها فقط.`,
      confirmLabel: "ترحيل الفاتورة",
      confirmVariant: "primary",
    },
  };
  const quotationNote = invoice.convertedFromQuotation
    ? ` سيتم حذف الفاتورة وإرجاع عرض السعر ${invoice.convertedFromQuotation.code} إلى حالة «مقبول» ليمكن تحويله مرة أخرى.`
    : "";
  const remove = {
    key: "delete",
    permission: "purchase-invoices.create",
    label: "حذف",
    icon: Trash2,
    variant: "danger-ghost",
    onClick: onDelete,
    confirm: {
      title: "حذف الفاتورة",
      message: `هل أنت متأكد من حذف فاتورة الشراء ${invoice.code}؟${quotationNote}`,
      confirmLabel: "حذف الفاتورة",
    },
  };
  const hasPostedReturn = (invoice.purchaseReturns ?? []).some((item) => item.status === "POSTED");
  const cancel = {
    key: "cancel",
    permission: "purchase-invoices.cancel",
    label: "إلغاء الفاتورة",
    icon: XCircle,
    variant: "danger-ghost",
    onClick: onCancel,
    disabled: hasPostedReturn,
    title: hasPostedReturn ? RETURN_BLOCKS_CANCEL : undefined,
    confirm: {
      title: "إلغاء الفاتورة",
      message: `سيتم سحب كميات الفاتورة من «${warehouse}» (حركة «إلغاء فاتورة شراء» في كارت الصنف). تبقى الفاتورة ظاهرة بحالة «ملغي»، ولا يمكن التراجع عن الإلغاء.`,
      confirmLabel: "إلغاء الفاتورة",
      cancelLabel: "رجوع",
    },
  };
  // A return of this invoice (the new return form starts with this invoice chosen and locked).
  const makeReturn = {
    key: "return",
    permission: "purchase-returns.create",
    label: "عمل مرتجع",
    icon: Undo2,
    variant: "secondary",
    to: `/purchase-returns/new?invoice=${invoice.id}`,
  };
  const byStatus = { DRAFT: [edit, post, remove], POSTED: [makeReturn, cancel], CANCELLED: [] };
  return byStatus[invoice.status] ?? [];
}
