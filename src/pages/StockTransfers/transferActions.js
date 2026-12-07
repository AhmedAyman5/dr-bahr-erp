// The buttons of a stock transfer's details page, from its state machine (week3flow §6.4):
//   DRAFT  تعديل · ترحيل · حذف       POSTED  إلغاء التحويل       CANCELLED  (nothing)
// ONE step: no "in transit" / "received". A plain function: the page passes what the buttons do.
// → the `actions` of components/documents/DocumentActions.
// Week 5: each action carries its permission key(s) (week5flow §6.6); DocumentActions hides it without them.
import { Pencil, Send, Trash2, XCircle } from "lucide-react";
import { isBranchScoped } from "../../utils/permissions";

// Branch scope (Week 5): a scoped user sees a transfer when its source OR destination is in his branch, but only the
// SOURCE branch may edit / post / delete / cancel it (else 403 fromWarehouseId). The answer carries
// fromWarehouse.branch { id, code, name } (no branchId key). true → read only for him: no actions + OTHER_BRANCH_TEXT.
export function isOtherBranchTransfer(user, transfer) {
  return isBranchScoped(user) && transfer.fromWarehouse?.branch?.id !== user?.branchId;
}

export const OTHER_BRANCH_TEXT = "التحويل ده من فرع تاني: تقدر تشوفه بس، والفرع المرسل هو اللي يعدّله أو يرحّله";

// shortStockText: "" or why ترحيل is disabled (lines that need more pieces than "من مخزن" has now).
// handlers = { onPost(), onCancel(), onDelete() }
export function getTransferActions(transfer, shortStockText, { onPost, onCancel, onDelete }) {
  const from = transfer.fromWarehouse?.name ?? "المخزن المحوَّل منه";
  const to = transfer.toWarehouse?.name ?? "المخزن المحوَّل إليه";
  const edit = {
    key: "edit",
    permission: "stock-transfers.create",
    label: "تعديل",
    icon: Pencil,
    variant: "secondary",
    to: `/stock-transfers/${transfer.id}/edit`,
  };
  const post = {
    key: "post",
    permission: "stock-transfers.post",
    label: "ترحيل",
    icon: Send,
    variant: "primary",
    onClick: onPost,
    disabled: Boolean(shortStockText),
    title: shortStockText,
    confirm: {
      title: "ترحيل التحويل",
      message: `سيتم إخراج كميات البنود من «${from}» وإدخالها إلى «${to}» في نفس اللحظة، بمتوسط تكلفة المخزن المحوَّل منه. بعد الترحيل لا يمكن تعديل التحويل أو حذفه، ويمكن إلغاؤه فقط.`,
      confirmLabel: "ترحيل التحويل",
      confirmVariant: "primary",
    },
  };
  const remove = {
    key: "delete",
    permission: "stock-transfers.create",
    label: "حذف",
    icon: Trash2,
    variant: "danger-ghost",
    onClick: onDelete,
    confirm: {
      title: "حذف التحويل",
      message: `هل أنت متأكد من حذف التحويل ${transfer.code}؟`,
      confirmLabel: "حذف التحويل",
    },
  };
  const cancel = {
    key: "cancel",
    permission: "stock-transfers.cancel",
    label: "إلغاء التحويل",
    icon: XCircle,
    variant: "danger-ghost",
    onClick: onCancel,
    confirm: {
      title: "إلغاء التحويل",
      message: `ستعود الكميات من «${to}» إلى «${from}» بنفس التكلفة التي خرجت بها. يبقى التحويل ظاهرًا بحالة «ملغي»، ولا يمكن التراجع عن الإلغاء.`,
      confirmLabel: "إلغاء التحويل",
      cancelLabel: "رجوع",
    },
  };
  const byStatus = { DRAFT: [edit, post, remove], POSTED: [cancel], CANCELLED: [] };
  return byStatus[transfer.status] ?? [];
}
