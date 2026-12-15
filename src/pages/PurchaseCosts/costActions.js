// The buttons of a purchase cost's details page, from its state machine (week10flow §6, FRONTEND PART 3):
//   DRAFT      تعديل · ترحيل · حذف        (purchase-costs.create / .post / .create)
//   POSTED     إلغاء المصاريف              (purchase-costs.cancel)
//   CANCELLED  (nothing; «عرض القيود» is DocumentEntriesButton)
// Each carries its permission key (DocumentActions hides it without it). → the `actions` of DocumentActions.
import { Pencil, Send, Trash2, XCircle } from "lucide-react";
import { formatMoney } from "../../utils/format";

// handlers = { onPost(), onCancel(), onDelete() }
export function getCostActions(cost, { onPost, onCancel, onDelete }) {
  const amount = formatMoney(cost.totalAmount);
  const invoice = cost.purchaseInvoice?.code ?? "";
  const edit = {
    key: "edit",
    permission: "purchase-costs.create",
    label: "تعديل",
    icon: Pencil,
    variant: "secondary",
    to: `/purchase-costs/${cost.id}/edit`,
  };
  const post = {
    key: "post",
    permission: "purchase-costs.post",
    label: "ترحيل",
    icon: Send,
    variant: "primary",
    onClick: onPost,
    confirm: {
      title: "ترحيل مصاريف الشراء",
      message: `الترحيل هيغيّر متوسط تكلفة أصناف الفاتورة ${invoice} ويعمل قيد بـ ${amount}. نصيب البضاعة اللي اتباعت قبل الترحيل بيروح على تكلفة المبيعات. بعد الترحيل مش هتقدر تعدّل المستند أو تمسحه، تقدر تلغيه بس.`,
      confirmLabel: "ترحيل المصاريف",
      confirmVariant: "primary",
    },
  };
  const remove = {
    key: "delete",
    permission: "purchase-costs.create",
    label: "حذف",
    icon: Trash2,
    variant: "danger-ghost",
    onClick: onDelete,
    confirm: {
      title: "حذف مصاريف الشراء",
      message: `هل أنت متأكد من حذف ${cost.code}؟ لن يُعاد استخدام رقمه.`,
      confirmLabel: "حذف المصاريف",
    },
  };
  const cancel = {
    key: "cancel",
    permission: "purchase-costs.cancel",
    label: "إلغاء المصاريف",
    icon: XCircle,
    variant: "danger-ghost",
    onClick: onCancel,
    confirm: {
      title: "إلغاء مصاريف الشراء",
      message:
        "الإلغاء هيشيل من المتوسط اللي لسه في المخزن ويعكس القيد بنفس التاريخ. نصيب البضاعة اللي اتباعت بيرجع على فروق وتسويات المخزون. مفيش رجوع في الإلغاء.",
      confirmLabel: "إلغاء المصاريف",
      cancelLabel: "رجوع",
    },
  };

  if (cost.status === "DRAFT") return [edit, post, remove];
  if (cost.status === "POSTED") return [cancel];
  return [];
}
