// The buttons of a stock count's sheet, from its state machine (week3flow §6.5):
//   DRAFT  تعديل البيانات · ترحيل · حذف       POSTED  (nothing: FINAL, there is no cancel)
// A plain function: the page passes what the buttons do. → the `actions` of components/documents/DocumentActions.
// Week 5: each action carries its permission key(s) (week5flow §6.6); DocumentActions hides it without them.
import { Pencil, Send, Trash2 } from "lucide-react";
import { formatNumber } from "../../utils/format";

// state = { dirty (unsaved counts on the sheet), savedCounted (saved lines with a counted quantity) }
// handlers = { onEdit(), onPost(), onDelete() }
export function getCountActions(count, { dirty, savedCounted }, { onEdit, onPost, onDelete }) {
  if (count.status !== "DRAFT") return [];

  const warehouse = count.warehouse?.name ?? "المخزن";
  const uncounted = count.lines.length - savedCounted;
  let postBlocked = "";
  if (dirty) postBlocked = "احفظ العد أولًا";
  else if (savedCounted === 0) postBlocked = "أدخل الكمية الفعلية لبند واحد على الأقل ثم احفظ";

  const edit = {
    key: "edit",
    permission: "stock-counts.create",
    label: "تعديل البيانات",
    icon: Pencil,
    variant: "secondary",
    onClick: onEdit,
  };
  const post = {
    key: "post",
    permission: "stock-counts.post",
    label: "ترحيل",
    icon: Send,
    variant: "primary",
    onClick: onPost,
    disabled: Boolean(postBlocked),
    title: postBlocked,
    confirm: {
      title: "ترحيل الجرد",
      message: `سيتم ضبط رصيد كل صنف مُعدود في «${warehouse}» على الكمية الفعلية، بحركة «تسوية جرد» بالفرق مقارنة بالرصيد وقت الترحيل. الأصناف غير المعدودة (${formatNumber(uncounted)}) لا تتغير. الترحيل نهائي ولا يمكن إلغاؤه — أي خطأ يُصحح بجرد جديد.`,
      confirmLabel: "ترحيل نهائي",
      confirmVariant: "danger",
    },
  };
  const remove = {
    key: "delete",
    permission: "stock-counts.create",
    label: "حذف",
    icon: Trash2,
    variant: "danger-ghost",
    onClick: onDelete,
    confirm: {
      title: "حذف الجرد",
      message: `هل أنت متأكد من حذف الجرد ${count.code}؟ لن يتغير أي رصيد.`,
      confirmLabel: "حذف الجرد",
    },
  };
  return [edit, post, remove];
}
