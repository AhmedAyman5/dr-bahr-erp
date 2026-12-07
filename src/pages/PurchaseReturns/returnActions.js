// The buttons of a return's details page, from its state machine (week2flow §6.3):
//   DRAFT      تعديل · ترحيل · حذف       POSTED  إلغاء المرتجع       CANCELLED  (nothing)
// A plain function: the page passes what the buttons do. → the `actions` of components/documents/DocumentActions.
// Week 5: each action carries its permission key(s) (week5flow §6.6); DocumentActions hides it without them.
import { Pencil, Send, Trash2, XCircle } from "lucide-react";

// postBlockedTitle: "" or why ترحيل is disabled (the invoice is no longer POSTED, not enough stock).
// handlers = { onPost(), onCancel(), onDelete() }
export function getReturnActions(ret, postBlockedTitle, { onPost, onCancel, onDelete }) {
  const warehouse = ret.warehouse?.name ?? "المخزن";
  const edit = {
    key: "edit",
    permission: "purchase-returns.create",
    label: "تعديل",
    icon: Pencil,
    variant: "secondary",
    to: `/purchase-returns/${ret.id}/edit`,
  };
  const post = {
    key: "post",
    permission: "purchase-returns.post",
    label: "ترحيل",
    icon: Send,
    variant: "primary",
    onClick: onPost,
    disabled: Boolean(postBlockedTitle),
    title: postBlockedTitle || undefined,
    confirm: {
      title: "ترحيل المرتجع",
      message: `سيتم إخراج كميات البنود من «${warehouse}» بمتوسط التكلفة الحالي. بعد الترحيل لا يمكن تعديل المرتجع أو حذفه، ويمكن إلغاؤه فقط.`,
      confirmLabel: "ترحيل المرتجع",
      confirmVariant: "primary",
    },
  };
  const remove = {
    key: "delete",
    permission: "purchase-returns.create",
    label: "حذف",
    icon: Trash2,
    variant: "danger-ghost",
    onClick: onDelete,
    confirm: {
      title: "حذف المرتجع",
      message: `هل أنت متأكد من حذف مرتجع الشراء ${ret.code}؟`,
      confirmLabel: "حذف المرتجع",
    },
  };
  const cancel = {
    key: "cancel",
    permission: "purchase-returns.cancel",
    label: "إلغاء المرتجع",
    icon: XCircle,
    variant: "danger-ghost",
    onClick: onCancel,
    confirm: {
      title: "إلغاء المرتجع",
      message: `ستعود كميات المرتجع إلى «${warehouse}» بنفس التكلفة التي خرجت بها، وتصبح متاحة للإرجاع مرة أخرى على الفاتورة. لا يمكن التراجع عن الإلغاء.`,
      confirmLabel: "إلغاء المرتجع",
      cancelLabel: "رجوع",
    },
  };
  const byStatus = { DRAFT: [edit, post, remove], POSTED: [cancel], CANCELLED: [] };
  return byStatus[ret.status] ?? [];
}
