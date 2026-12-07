// The buttons of a sales invoice's details page, from its state machine (week3flow §6.2):
//   DRAFT      تعديل · ترحيل · حذف       POSTED  عمل مرتجع · إلغاء الفاتورة (not while a POSTED sales return exists)
//   CANCELLED  (nothing)
// A plain function: the page passes what the buttons do. → the `actions` of components/documents/DocumentActions.
// Week 5: each action carries its permission key(s) (week5flow §6.6); DocumentActions hides it without them.
import { Pencil, Send, Trash2, Undo2, XCircle } from "lucide-react";

const RETURN_BLOCKS_CANCEL = "عليها مرتجع مُرحّل، ألغِ المرتجع أولًا";

// postBlockReason: "" or why ترحيل is disabled (lines that need more pieces than the warehouse has now, or the
// customer's credit limit). handlers = { onPost(), onCancel(), onDelete() }
export function getInvoiceActions(invoice, postBlockReason, { onPost, onCancel, onDelete }) {
  const warehouse = invoice.warehouse?.name ?? "المخزن";
  const edit = {
    key: "edit",
    permission: "sales-invoices.create",
    label: "تعديل",
    icon: Pencil,
    variant: "secondary",
    to: `/sales-invoices/${invoice.id}/edit`,
  };
  const post = {
    key: "post",
    permission: "sales-invoices.post",
    label: "ترحيل",
    icon: Send,
    variant: "primary",
    onClick: onPost,
    disabled: Boolean(postBlockReason),
    title: postBlockReason,
    confirm: {
      title: "ترحيل الفاتورة",
      message: `سيتم إخراج كميات البنود من «${warehouse}» بمتوسط التكلفة الحالي وحفظ تكلفة البضاعة المباعة. بعد الترحيل لا يمكن تعديل الفاتورة أو حذفها، ويمكن إلغاؤها فقط.`,
      confirmLabel: "ترحيل الفاتورة",
      confirmVariant: "primary",
    },
  };
  const quotationNote = invoice.convertedFromQuotation
    ? ` سيتم حذف الفاتورة وإرجاع عرض السعر ${invoice.convertedFromQuotation.code} إلى حالة «مقبول» ليمكن تحويله مرة أخرى.`
    : "";
  const remove = {
    key: "delete",
    permission: "sales-invoices.create",
    label: "حذف",
    icon: Trash2,
    variant: "danger-ghost",
    onClick: onDelete,
    confirm: {
      title: "حذف الفاتورة",
      message: `هل أنت متأكد من حذف فاتورة البيع ${invoice.code}؟${quotationNote}`,
      confirmLabel: "حذف الفاتورة",
    },
  };
  const hasPostedReturn = (invoice.salesReturns ?? []).some((item) => item.status === "POSTED");
  const cancel = {
    key: "cancel",
    permission: "sales-invoices.cancel",
    label: "إلغاء الفاتورة",
    icon: XCircle,
    variant: "danger-ghost",
    onClick: onCancel,
    disabled: hasPostedReturn,
    title: hasPostedReturn ? RETURN_BLOCKS_CANCEL : undefined,
    confirm: {
      title: "إلغاء الفاتورة",
      message: `سيتم إرجاع كميات الفاتورة إلى «${warehouse}» بنفس التكلفة التي خرجت بها (حركة «إلغاء فاتورة بيع» في كارت الصنف). تبقى الفاتورة ظاهرة بحالة «ملغي»، ولا يمكن التراجع عن الإلغاء.`,
      confirmLabel: "إلغاء الفاتورة",
      cancelLabel: "رجوع",
    },
  };
  const makeReturn = {
    key: "return",
    permission: "sales-returns.create",
    label: "عمل مرتجع",
    icon: Undo2,
    variant: "secondary",
    to: `/sales-returns/new?invoice=${invoice.id}`,
  };
  const byStatus = { DRAFT: [edit, post, remove], POSTED: [makeReturn, cancel], CANCELLED: [] };
  return byStatus[invoice.status] ?? [];
}
