// The buttons of a voucher's details page, from its state machine (week4flow §6.3):
//   DRAFT      تعديل · ترحيل · حذف
//   POSTED     إلغاء <سند قبض / سند صرف>   (the entry is reversed with the same date)
//   CANCELLED  (nothing; "عرض القيود" is DocumentEntriesButton)
// A plain function: the page passes what the buttons do. → the `actions` of components/documents/DocumentActions.
// Week 5: each action carries its permission key(s) (week5flow §6.6); DocumentActions hides it without them.
import { Pencil, Send, Trash2, XCircle } from "lucide-react";
import { formatMoney } from "../../utils/format";
import { getVoucherParty } from "./voucherTypes";

// "… ويقل رصيد «صيدلية الشفاء» بنفس المبلغ." / "… ويُسجل على حساب «مصروفات عامة»."
// The customer / supplier balance moves by config.partySign (the signed balance the app shows).
function partyText(config, voucher) {
  const party = getVoucherParty(voucher);
  const name = party?.name ?? "-";
  if (voucher.partyType === "ACCOUNT") return `ويُسجل على حساب «${name}».`;
  const verb = config.partySign[voucher.partyType] < 0 ? "يقل" : "يزيد";
  return `و${verb} رصيد «${name}» بنفس المبلغ.`;
}

// handlers = { onPost(), onCancel(), onDelete() }
export function getVoucherActions(config, voucher, { onPost, onCancel, onDelete }) {
  const module = config.basePath.slice(1); // "receipt-vouchers" / "payment-vouchers" (the permission keys)
  const edit = {
    key: "edit",
    permission: `${module}.create`,
    label: "تعديل",
    icon: Pencil,
    variant: "secondary",
    to: `${config.basePath}/${voucher.id}/edit`,
  };
  const post = {
    key: "post",
    permission: `${module}.post`,
    label: "ترحيل",
    icon: Send,
    variant: "primary",
    onClick: onPost,
    confirm: {
      title: `ترحيل ${config.singular}`,
      message: `${config.postCashText(formatMoney(voucher.amount), voucher.cashAccount?.name ?? "-")} ${partyText(config, voucher)} بعد الترحيل لا يمكن تعديل السند أو حذفه، يمكن إلغاؤه فقط.`,
      confirmLabel: `ترحيل ${config.singular}`,
      confirmVariant: "primary",
    },
  };
  const remove = {
    key: "delete",
    permission: `${module}.create`,
    label: "حذف",
    icon: Trash2,
    variant: "danger-ghost",
    onClick: onDelete,
    confirm: {
      title: `حذف ${config.singular}`,
      message: `هل أنت متأكد من حذف ${config.singular} ${voucher.code}؟ لن يُعاد استخدام رقمه.`,
      confirmLabel: `حذف ${config.singular}`,
    },
  };
  const cancel = {
    key: "cancel",
    permission: `${module}.cancel`,
    label: `إلغاء ${config.singular}`,
    icon: XCircle,
    variant: "danger-ghost",
    onClick: onCancel,
    confirm: {
      title: `إلغاء ${config.singular}`,
      message: `سيتم إلغاء ${config.singular} وعكس قيده بنفس التاريخ.`,
      confirmLabel: `إلغاء ${config.singular}`,
      cancelLabel: "رجوع",
    },
  };

  if (voucher.status === "DRAFT") return [edit, post, remove];
  if (voucher.status === "POSTED") return [cancel];
  return [];
}
