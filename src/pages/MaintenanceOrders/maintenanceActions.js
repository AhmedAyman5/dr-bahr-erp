// The buttons of a maintenance order's details page, from its state machine (week8flow §6.2) and each one's key:
//   RECEIVED   بدء الصيانة · تعديل · حذف · إلغاء الأمر
//   IN_REPAIR  جاهز (asks for the result) · تعديل · إلغاء الأمر
//   READY      تسليم (maintenance.deliver) · رجّعه للصيانة · تعديل · إلغاء الأمر
//   DELIVERED  إلغاء الأمر (the parts come back, the entry is reversed)
//   CANCELLED  nothing
// بدء الصيانة / جاهز / تسليم / إلغاء الأمر open the page's dialogs (a diagnosis, the result, the date, the reason):
// no confirm here. حذف and رجّعه للصيانة ask with a ConfirmDialog. Keys: maintenance.create (edit, delete, status),
// maintenance.deliver, maintenance.cancel (DocumentActions hides what the user may not do).
// A plain function → the `actions` of DocumentActions.
import { CheckCircle2, PackageCheck, Pencil, Trash2, Undo2, Wrench, XCircle } from "lucide-react";

// handlers = { onStart(), onReady(), onDeliver(), onBackToRepair(), onDelete(), onCancel() }
// deliver = { disabled, title } (e.g. unsaved parts).
export function getMaintenanceActions(order, handlers, deliver = {}) {
  const edit = {
    key: "edit",
    permission: "maintenance.create",
    label: "تعديل",
    icon: Pencil,
    variant: "secondary",
    to: `/maintenance-orders/${order.id}/edit`,
  };
  const start = {
    key: "start",
    permission: "maintenance.create",
    label: "بدء الصيانة",
    icon: Wrench,
    variant: "primary",
    onClick: handlers.onStart,
  };
  const ready = {
    key: "ready",
    permission: "maintenance.create",
    label: "جاهز",
    icon: CheckCircle2,
    variant: "primary",
    onClick: handlers.onReady,
  };
  const deliverAction = {
    key: "deliver",
    permission: "maintenance.deliver",
    label: "تسليم",
    icon: PackageCheck,
    variant: "primary",
    onClick: handlers.onDeliver,
    disabled: deliver.disabled,
    title: deliver.title,
  };
  const backToRepair = {
    key: "back",
    permission: "maintenance.create",
    label: "رجّعه للصيانة",
    icon: Undo2,
    variant: "secondary",
    onClick: handlers.onBackToRepair,
    confirm: {
      title: "رجّعه للصيانة",
      message: "الأمر هيرجع «تحت الصيانة»، وقطع الغيار والنتيجة هيفضلوا زي ما هم.",
      confirmLabel: "رجّعه للصيانة",
      confirmVariant: "primary",
      cancelLabel: "رجوع",
    },
  };
  const remove = {
    key: "delete",
    permission: "maintenance.create",
    label: "حذف",
    icon: Trash2,
    variant: "danger-ghost",
    onClick: handlers.onDelete,
    confirm: {
      title: "حذف الأمر",
      message: `هل أنت متأكد من حذف الأمر ${order.code}؟ لن يُعاد استخدام رقمه.`,
      confirmLabel: "حذف الأمر",
    },
  };
  const cancel = {
    key: "cancel",
    permission: "maintenance.cancel",
    label: "إلغاء الأمر",
    icon: XCircle,
    variant: "danger-ghost",
    onClick: handlers.onCancel,
  };

  if (order.status === "RECEIVED") return [start, edit, remove, cancel];
  if (order.status === "IN_REPAIR") return [ready, edit, cancel];
  if (order.status === "READY") return [deliverAction, backToRepair, edit, cancel];
  if (order.status === "DELIVERED") return [cancel];
  return [];
}
