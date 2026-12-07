// The buttons of a journal entry's details page, from its state machine (week4flow §6.1 / 6.2):
//   MANUAL     DRAFT  تعديل · ترحيل · حذف       POSTED (not a reversal)  إلغاء القيد       CANCELLED  (nothing)
//   automatic  (nothing: cancel the DOCUMENT itself; its entry then gets a reversal)
//   a reversing entry (isReversal) can't be cancelled.
// A plain function: the page passes what the buttons do.
// → the `actions` of components/documents/DocumentActions.
// Week 5: each action carries its permission key(s) (week5flow §6.6); DocumentActions hides it without them.
import { Pencil, Send, Trash2, XCircle } from "lucide-react";

// handlers = { onPost(), onCancel(), onDelete() }
export function getEntryActions(entry, { onPost, onCancel, onDelete }) {
  if (entry.sourceType !== "MANUAL") return [];

  const edit = {
    key: "edit",
    permission: "journal-entries.create",
    label: "تعديل",
    icon: Pencil,
    variant: "secondary",
    to: `/journal-entries/${entry.id}/edit`,
  };
  const post = {
    key: "post",
    permission: "journal-entries.post",
    label: "ترحيل",
    icon: Send,
    variant: "primary",
    onClick: onPost,
    confirm: {
      title: "ترحيل القيد",
      message: "بعد الترحيل يؤثر القيد على أرصدة الحسابات ولا يمكن تعديله أو حذفه، يمكن إلغاؤه فقط بقيد عكسي.",
      confirmLabel: "ترحيل القيد",
      confirmVariant: "primary",
    },
  };
  const remove = {
    key: "delete",
    permission: "journal-entries.create",
    label: "حذف",
    icon: Trash2,
    variant: "danger-ghost",
    onClick: onDelete,
    confirm: {
      title: "حذف القيد",
      message: `هل أنت متأكد من حذف القيد ${entry.code}؟ لن يُعاد استخدام رقمه.`,
      confirmLabel: "حذف القيد",
    },
  };
  const cancel = {
    key: "cancel",
    permission: "journal-entries.cancel",
    label: "إلغاء القيد",
    icon: XCircle,
    variant: "danger-ghost",
    onClick: onCancel,
    confirm: {
      title: "إلغاء القيد",
      message: "سيتم إنشاء قيد عكسي بنفس التاريخ يلغي أثر هذا القيد على كل الحسابات. لا يمكن التراجع عن الإلغاء.",
      confirmLabel: "إلغاء القيد",
      cancelLabel: "رجوع",
    },
  };

  if (entry.status === "DRAFT") return [edit, post, remove];
  if (entry.status === "POSTED" && !entry.isReversal) return [cancel];
  return [];
}
