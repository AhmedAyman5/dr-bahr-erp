// The dialogs of a maintenance order's actions (each asks for something before calling the API):
//   StartDialog   «بدء الصيانة»  RECEIVED → IN_REPAIR, «التشخيص» optional
//   ReadyDialog   «جاهز»         IN_REPAIR → READY, «النتيجة»* + «التشخيص»
//   DeliverDialog «تسليم»        READY → DELIVERED, «تاريخ التسليم»* (today, not before the received date)
//   CancelDialog  «إلغاء الأمر»   any status but CANCELLED, «سبب الإلغاء» optional (kept in the audit log)
// The page renders the open one: onSubmit(values) runs the action (a promise); its error comes back as `error`
// (the Alert on top) or `fieldError` (under the dialog's field). Rendered only while open: the fields start fresh.
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import DateInput from "../../../components/ui/DateInput";
import Modal from "../../../components/ui/Modal";
import Select from "../../../components/ui/Select";
import Textarea from "../../../components/ui/Textarea";
import { toDay, todayDay } from "../../../utils/dates";
import { MAINTENANCE_RESULTS } from "../../../utils/labels";
import { REASON_MAX, TEXT_MAX } from "../maintenanceHelpers";

const FORM_ID = "maintenance-action-form";
const DELIVER_BEFORE_TEXT = "تاريخ التسليم مينفعش يكون قبل الاستلام";

// The shell: title, the top error, the fields (a form: Enter submits), the confirm button + "رجوع".
function ActionDialog({ title, error, saving, confirmLabel, confirmVariant = "primary", onSubmit, onClose, children }) {
  return (
    <Modal
      open
      title={title}
      onClose={onClose}
      closeDisabled={saving}
      cancelLabel="رجوع"
      footer={
        <Button type="submit" form={FORM_ID} variant={confirmVariant} loading={saving}>
          {confirmLabel}
        </Button>
      }
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
        className="space-y-4"
      >
        {error && <Alert type="error">{error}</Alert>}
        {children}
      </form>
    </Modal>
  );
}

export function StartDialog({ error, saving, onSubmit, onClose }) {
  const [diagnosis, setDiagnosis] = useState("");
  return (
    <ActionDialog
      title="بدء الصيانة"
      error={error}
      saving={saving}
      confirmLabel="بدء الصيانة"
      onSubmit={() => onSubmit({ diagnosis })}
      onClose={onClose}
    >
      <p className="text-sm text-slate-700">الأمر هيبقى «تحت الصيانة». لسه مفيش حاجة بتخرج من المخزن.</p>
      <Textarea
        label="التشخيص"
        rows={3}
        maxLength={TEXT_MAX}
        value={diagnosis}
        onChange={(event) => setDiagnosis(event.target.value)}
        placeholder="اختياري: الفني لقى إيه"
        disabled={saving}
      />
    </ActionDialog>
  );
}

export function ReadyDialog({ order, error, fieldError, saving, onSubmit, onClose }) {
  const [result, setResult] = useState(order.result ?? "");
  const [diagnosis, setDiagnosis] = useState(order.diagnosis ?? "");
  const [missing, setMissing] = useState(false);

  function submit() {
    if (!result) {
      setMissing(true);
      return;
    }
    onSubmit({ result, diagnosis });
  }

  return (
    <ActionDialog title="الجهاز جاهز" error={error} saving={saving} confirmLabel="جاهز" onSubmit={submit} onClose={onClose}>
      <p className="text-sm text-slate-700">الأمر هيبقى «جاهز» للتسليم. اختار النتيجة: الجهاز اتعمل فيه إيه.</p>
      <Select
        label="النتيجة"
        required
        value={result}
        onChange={(event) => {
          setResult(event.target.value);
          setMissing(false);
        }}
        options={MAINTENANCE_RESULTS}
        placeholder="اختار النتيجة"
        error={missing ? "اختار النتيجة الأول" : fieldError}
        readOnly={saving}
      />
      <Textarea
        label="التشخيص"
        rows={3}
        maxLength={TEXT_MAX}
        value={diagnosis}
        onChange={(event) => setDiagnosis(event.target.value)}
        disabled={saving}
      />
    </ActionDialog>
  );
}

export function DeliverDialog({ order, error, fieldError, saving, onSubmit, onClose }) {
  const [deliveredDate, setDeliveredDate] = useState(todayDay());
  const [invalid, setInvalid] = useState(false);
  const [dateError, setDateError] = useState("");
  const receivedDay = toDay(order.receivedDate);
  const hasParts = order.parts.length > 0;

  function submit() {
    if (invalid) return setDateError("تاريخ غير صحيح");
    if (!deliveredDate) return setDateError("تاريخ التسليم مطلوب");
    if (deliveredDate < receivedDay) return setDateError(DELIVER_BEFORE_TEXT);
    onSubmit({ deliveredDate });
  }

  return (
    <ActionDialog title="تسليم الجهاز" error={error} saving={saving} confirmLabel="تسليم" onSubmit={submit} onClose={onClose}>
      <p className="text-sm text-slate-700">
        {hasParts
          ? "قطع الغيار هتخرج من مخازنها بمتوسط التكلفة، ويتعمل قيد مصروفات الضمان."
          : "مفيش قطع غيار على الأمر: مفيش حاجة هتخرج من المخزن، ومفيش قيد."}
      </p>
      <DateInput
        label="تاريخ التسليم"
        required
        value={deliveredDate}
        onChange={(value, meta) => {
          setDeliveredDate(value);
          setInvalid(meta.invalid);
          setDateError("");
        }}
        error={dateError || fieldError}
        disabled={saving}
      />
    </ActionDialog>
  );
}

export function CancelDialog({ order, error, saving, onSubmit, onClose }) {
  const [reason, setReason] = useState("");
  const delivered = order.status === "DELIVERED";
  return (
    <ActionDialog
      title="إلغاء الأمر"
      error={error}
      saving={saving}
      confirmLabel="إلغاء الأمر"
      confirmVariant="danger"
      onSubmit={() => onSubmit({ reason })}
      onClose={onClose}
    >
      <p className="text-sm text-slate-700">
        {delivered && order.parts.length > 0
          ? "قطع الغيار هترجع المخزن بنفس التكلفة اللي خرجت بيها، والقيد هيتعكس."
          : "الأمر هيتقفل «ملغي». مفيش حاجة اتحركت في المخزن أو الحسابات."}
      </p>
      {order.chargeInvoice && (
        <p className="text-sm text-slate-700">
          فاتورة الأجرة <bdi>{order.chargeInvoice.code}</bdi> هتفضل مربوطة بالأمر زي ما هي: لو عايز تلغيها، ألغيها من صفحتها.
        </p>
      )}
      <Textarea
        label="سبب الإلغاء"
        rows={2}
        maxLength={REASON_MAX}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        placeholder="اختياري: بيتسجل في سجل العمليات"
        disabled={saving}
      />
    </ActionDialog>
  );
}
