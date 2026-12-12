// Runs the action of the open dialog of a maintenance order (components/OrderDialogs): «بدء الصيانة», «جاهز», «تسليم»,
// «إلغاء الأمر». The page renders it with key={dialog}, so every opening starts clean.
// - success → onDone(updated, message): the page shows the order the server returned + the message.
// - an error of the dialog's own field (the result, the delivery date) → under that field; the dialog stays.
// - 409 INVALID_STATUS, 404 or a part refused (lines.N: the stock at the delivery) → onPageError(err, action): the
//   dialog closes and the page shows it + refreshes.
// - anything else → the dialog's Alert.
import { useState } from "react";
import { getLineError } from "../../../utils/errors";
import { getMaintenanceErrorMessage } from "../maintenanceErrors";
import { cancelOrder, changeStatus, deliverOrder } from "../maintenanceOrdersApi";
import { CancelDialog, DeliverDialog, ReadyDialog, StartDialog } from "./OrderDialogs";

// The field each dialog shows under its input.
const DIALOG_FIELDS = { ready: "result", deliver: "deliveredDate" };

// dialog = "start" | "ready" | "deliver" | "cancel"
function OrderActionDialog({ dialog, order, onClose, onDone, onPageError }) {
  const [error, setError] = useState({ message: "", field: "" });
  const [saving, setSaving] = useState(false);

  async function run(action, call, message) {
    setSaving(true);
    try {
      const updated = await call();
      onDone(updated, message(updated));
    } catch (err) {
      const { code, field } = err?.response?.data || {};
      if (code !== "INVALID_STATUS" && field && field === DIALOG_FIELDS[dialog]) {
        setError({ message: "", field: getMaintenanceErrorMessage(err, { action }) });
      } else if (code === "INVALID_STATUS" || getLineError(err) || err?.response?.status === 404) {
        onPageError(err, action);
        return;
      } else {
        setError({ message: getMaintenanceErrorMessage(err, { action }), field: "" });
      }
      setSaving(false);
    }
  }

  const common = { order, error: error.message, fieldError: error.field, saving, onClose };
  if (dialog === "start") {
    return (
      <StartDialog
        {...common}
        onSubmit={({ diagnosis }) =>
          run("status", () => changeStatus(order.id, { status: "IN_REPAIR", diagnosis }), () => `الأمر ${order.code} بقى «تحت الصيانة»`)
        }
      />
    );
  }
  if (dialog === "ready") {
    return (
      <ReadyDialog
        {...common}
        onSubmit={({ result, diagnosis }) =>
          run("status", () => changeStatus(order.id, { status: "READY", result, diagnosis }), () => `الأمر ${order.code} بقى «جاهز» للتسليم`)
        }
      />
    );
  }
  if (dialog === "deliver") {
    return (
      <DeliverDialog
        {...common}
        onSubmit={({ deliveredDate }) =>
          run("deliver", () => deliverOrder(order.id, deliveredDate), (updated) =>
            updated.journalEntry
              ? `تم تسليم الجهاز: قطع الغيار خرجت من المخزن واتعمل القيد ${updated.journalEntry.code}`
              : "تم تسليم الجهاز",
          )
        }
      />
    );
  }
  if (dialog === "cancel") {
    return (
      <CancelDialog
        {...common}
        onSubmit={({ reason }) =>
          run("cancel", () => cancelOrder(order.id, reason), () =>
            order.status === "DELIVERED" && order.journalEntry
              ? `تم إلغاء الأمر ${order.code}: قطع الغيار رجعت المخزن والقيد اتعكس`
              : `تم إلغاء الأمر ${order.code}`,
          )
        }
      />
    );
  }
  return null;
}

export default OrderActionDialog;
