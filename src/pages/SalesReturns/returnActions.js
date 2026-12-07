// The buttons of a sales return's details page, from its state machine (week3flow §6.3):
//   DRAFT      تعديل · ترحيل · حذف       POSTED  إلغاء المرتجع       CANCELLED  (nothing)
// A plain function: the page passes what the buttons do. → the `actions` of components/documents/DocumentActions.
// Week 5: each action carries its permission key(s) (week5flow §6.6); DocumentActions hides it without them.
import { Pencil, Send, Trash2, XCircle } from "lucide-react";

// postBlockedTitle: "" or why ترحيل is disabled (the invoice is no longer POSTED).
// handlers = { onPost(), onCancel(), onDelete() }
export function getReturnActions(ret, postBlockedTitle, { onPost, onCancel, onDelete }) {
  const warehouse = ret.warehouse?.name ?? "المخزن";
  const edit = {
    key: "edit",
    permission: "sales-returns.create",
    label: "تعديل",
    icon: Pencil,
    variant: "secondary",
    to: `/sales-returns/${ret.id}/edit`,
  };
  const post = {
    key: "post",
    permission: "sales-returns.post",
    label: "ترحيل",
    icon: Send,
    variant: "primary",
    onClick: onPost,
    disabled: Boolean(postBlockedTitle),
    title: postBlockedTitle || undefined,
    confirm: {
      title: "ترحيل المرتجع",
      message: `سيتم إرجاع كميات البنود إلى «${warehouse}» بنفس التكلفة التي خرجت بها في الفاتورة. بعد الترحيل لا يمكن تعديل المرتجع أو حذفه، ويمكن إلغاؤه فقط.`,
      confirmLabel: "ترحيل المرتجع",
      confirmVariant: "primary",
    },
  };
  const remove = {
    key: "delete",
    permission: "sales-returns.create",
    label: "حذف",
    icon: Trash2,
    variant: "danger-ghost",
    onClick: onDelete,
    confirm: {
      title: "حذف المرتجع",
      message: `هل أنت متأكد من حذف مرتجع البيع ${ret.code}؟`,
      confirmLabel: "حذف المرتجع",
    },
  };
  const cancel = {
    key: "cancel",
    permission: "sales-returns.cancel",
    label: "إلغاء المرتجع",
    icon: XCircle,
    variant: "danger-ghost",
    onClick: onCancel,
    confirm: {
      title: "إلغاء المرتجع",
      message: `سيتم إخراج كميات المرتجع من «${warehouse}» مرة أخرى بمتوسط التكلفة الحالي، وتصبح متاحة للإرجاع مرة أخرى على الفاتورة. لا يمكن التراجع عن الإلغاء.`,
      confirmLabel: "إلغاء المرتجع",
      cancelLabel: "رجوع",
    },
  };
  const byStatus = { DRAFT: [edit, post, remove], POSTED: [cancel], CANCELLED: [] };
  return byStatus[ret.status] ?? [];
}
