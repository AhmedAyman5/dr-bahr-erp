// The buttons of a scrap note's details page, from its state machine (week8flow §6.2):
//   DRAFT      تعديل · ترحيل · حذف
//   POSTED     إلغاء الإذن   (the pieces come back at the same cost, the entry is reversed)
//   CANCELLED  (nothing; "عرض القيود" is DocumentEntriesButton)
// Each action carries its permission key (scrap-notes.create / post / cancel): أمين مخزن makes the note, محاسب posts
// it (DocumentActions hides what the user may not do). A plain function → the `actions` of DocumentActions.
import { Pencil, Send, Trash2, XCircle } from "lucide-react";

// handlers = { onPost(), onCancel(), onDelete() }; post = { disabled, title } when the stock is short now.
export function getScrapActions(note, { onPost, onCancel, onDelete }, post = {}) {
  const warehouse = note.warehouse?.name ?? "المخزن";
  const edit = {
    key: "edit",
    permission: "scrap-notes.create",
    label: "تعديل",
    icon: Pencil,
    variant: "secondary",
    to: `/scrap-notes/${note.id}/edit`,
  };
  const postAction = {
    key: "post",
    permission: "scrap-notes.post",
    label: "ترحيل",
    icon: Send,
    variant: "primary",
    onClick: onPost,
    disabled: post.disabled,
    title: post.title,
    confirm: {
      title: "ترحيل الإذن",
      message: `البضاعة هتخرج من «${warehouse}» بمتوسط التكلفة، وتتسجل على «الهالك والتالف». بعد الترحيل لا يمكن تعديل الإذن أو حذفه، يمكن إلغاؤه فقط.`,
      confirmLabel: "ترحيل الإذن",
      confirmVariant: "primary",
    },
  };
  const remove = {
    key: "delete",
    permission: "scrap-notes.create",
    label: "حذف",
    icon: Trash2,
    variant: "danger-ghost",
    onClick: onDelete,
    confirm: {
      title: "حذف الإذن",
      message: `هل أنت متأكد من حذف الإذن ${note.code}؟ لن يُعاد استخدام رقمه.`,
      confirmLabel: "حذف الإذن",
    },
  };
  const cancel = {
    key: "cancel",
    permission: "scrap-notes.cancel",
    label: "إلغاء الإذن",
    icon: XCircle,
    variant: "danger-ghost",
    onClick: onCancel,
    confirm: {
      title: "إلغاء الإذن",
      message: `البضاعة هترجع «${warehouse}» بنفس التكلفة اللي خرجت بيها، والقيد هيتعكس بنفس التاريخ.`,
      confirmLabel: "إلغاء الإذن",
      cancelLabel: "رجوع",
    },
  };

  if (note.status === "DRAFT") return [edit, postAction, remove];
  if (note.status === "POSTED") return [cancel];
  return [];
}
