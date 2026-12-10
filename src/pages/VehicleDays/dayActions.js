// The buttons of a vehicle day's page, from its state machine (week7flow §6.3):
//   DRAFT      تعديل · قفل اليومية · حذف   (+ the deliveries, edited in their card)
//   POSTED     إلغاء اليومية               (only the vehicle's LAST closed day: the server says which one)
//   CANCELLED  (nothing; «عرض القيود» is DocumentEntriesButton, when the day had an entry)
// Each carries its permission key(s) (DocumentActions hides it without them). قفل = PATCH the numbers (create) + post.
// The close and the edit open a modal (no confirm here: the close dialog asks itself). → DocumentActions' `actions`.
import { Lock, Pencil, Trash2, XCircle } from "lucide-react";

// handlers = { onEdit(), onClose(), onCancel(), onDelete() }
export function getDayActions(day, { onEdit, onClose, onCancel, onDelete }) {
  const edit = {
    key: "edit",
    permission: "vehicle-days.create",
    label: "تعديل",
    icon: Pencil,
    variant: "secondary",
    onClick: onEdit,
  };
  const close = {
    key: "close",
    permissions: ["vehicle-days.create", "vehicle-days.post"],
    label: "قفل اليومية",
    icon: Lock,
    variant: "primary",
    onClick: onClose,
  };
  const remove = {
    key: "delete",
    permission: "vehicle-days.create",
    label: "حذف",
    icon: Trash2,
    variant: "danger-ghost",
    onClick: onDelete,
    confirm: {
      title: "حذف اليومية",
      message: `هل أنت متأكد من حذف اليومية ${day.code}؟ التوصيلات بتتمسح معاها، والتاريخ بيبقى متاح تاني للعربية. رقمها مش هيتكرر.`,
      confirmLabel: "حذف اليومية",
    },
  };
  const cancel = {
    key: "cancel",
    permission: "vehicle-days.cancel",
    label: "إلغاء اليومية",
    icon: XCircle,
    variant: "danger-ghost",
    onClick: onCancel,
    confirm: {
      title: "إلغاء اليومية",
      message:
        "سيتم إلغاء اليومية وعكس قيد التسوية بنفس التاريخ: العهدة والعجز بيرجعوا زي ما كانوا قبل القفل. عداد العربية مش بيرجع. بتتلغي بس آخر يومية مقفولة للعربية.",
      confirmLabel: "إلغاء اليومية",
      cancelLabel: "رجوع",
    },
  };

  if (day.status === "DRAFT") return [edit, close, remove];
  if (day.status === "POSTED") return [cancel];
  return [];
}
