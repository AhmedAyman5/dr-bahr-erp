// «قفل اليومية» (week7flow §11.4 CLOSE, vehicle-days.txt 4 + 7): the evening settlement with the driver.
//   المفروض معاه         summary.custody.expected (read only)
//   سلّم كام؟*            handedAmount — "0" and locked when expected < 0 («هيترد للسواق»)
//   العجز / الزيادة       live = expected − handed: > 0 red «عجز على السواق», < 0 «زيادة عهدة»
//   عجز بضاعة على السواق  goodsShortageAmount (default 0), only when a count of the day found a difference
//   الخزنة اللي استلمت    cashAccountId: GET /accounts/cash WITHOUT the vans' custodies; empty = the branch's cash box
//   عداد آخر اليوم (كم)   odometerEnd (≥ the day's start)
// «قفل اليومية» → the confirm view («قفل اليومية هيعمل قيد التسوية. متأكد؟», in the same modal) → PATCH the four
// fields, then POST /:id/post. A failed PATCH changes nothing; a failed POST leaves the day OPEN with the saved numbers
// (onSaved(day) shows them on the page) and the error stays here.
// Usage: <CloseDayModal day={day} onClose={…} onSaved={(day) => …} onClosed={(day) => …} />
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import Select from "../../../components/ui/Select";
import useLoadData from "../../../hooks/useLoadData";
import { formatMoney } from "../../../utils/format";
import {
  getCloseForm,
  getDayErrorMessage,
  getExpected,
  getShortagePreview,
  hasCountDifferences,
  isNegativeCustody,
  receivingBoxOptions,
  validateCloseForm,
} from "../dayForm";
import { closeVehicleDay, getCashAccounts, saveCloseFields } from "../vehicleDaysApi";

const FORM_ID = "close-vehicle-day-form";
const FIELDS = ["handedAmount", "goodsShortageAmount", "cashAccountId", "odometerEnd"];
const SHORTAGE_STYLES = {
  shortage: { text: "عجز على السواق", className: "border-red-200 bg-red-50 text-red-700" },
  excess: { text: "زيادة عهدة", className: "border-amber-200 bg-amber-50 text-amber-700" },
  even: { text: "مفيش عجز", className: "border-green-200 bg-green-50 text-green-700" },
};

function ShortagePreview({ preview }) {
  if (!preview) return <p className="text-sm text-slate-500">العجز / الزيادة بيظهر لما تكتب المبلغ.</p>;
  const style = SHORTAGE_STYLES[preview.kind];
  return (
    <div role="status" className={`flex items-baseline justify-between rounded-lg border px-4 py-3 ${style.className}`}>
      <span className="font-semibold">{style.text}</span>
      <span dir="ltr" className="text-xl font-bold">
        {preview.text}
      </span>
    </div>
  );
}

function CloseDayModal({ day, onClose, onSaved, onClosed }) {
  const expected = getExpected(day);
  const negative = isNegativeCustody(day);
  const showGoods = hasCountDifferences(day.summary);
  const [initialForm] = useState(() => getCloseForm(day));
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [topError, setTopError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);

  // The receiving boxes; a 403 (a custom role) or any failure → no list: the branch's cash box is used.
  const cash = useLoadData(getCashAccounts, []);
  const boxes = receivingBoxOptions(cash.data ?? []);
  const preview = getShortagePreview(expected, form.handedAmount);
  const dirty = FIELDS.some((key) => form[key] !== initialForm[key]);

  function change(changes) {
    const cleared = { ...errors };
    for (const key of Object.keys(changes)) delete cleared[key];
    setForm({ ...form, ...changes });
    setErrors(cleared);
  }

  function handleSubmit(event) {
    event.preventDefault();
    setTopError("");
    const result = validateCloseForm(form, { odometerStart: day.odometerStart, negative });
    setErrors(result.errors);
    if (result.ok) setConfirming(true);
  }

  function showError(err, prefix = "") {
    const message = getDayErrorMessage(err);
    const { code, field } = err.response?.data || {};
    setConfirming(false);
    if (FIELDS.includes(field)) {
      setErrors({ ...errors, [field]: message });
      setTopError(prefix);
    } else {
      setTopError(`${prefix}${message}`);
    }
    if (code === "DOES_NOT_EXIST" && field === "cashAccountId") {
      setForm({ ...form, cashAccountId: "" });
      cash.refresh();
    }
  }

  async function handleClose() {
    setSaving(true);
    let saved;
    try {
      saved = await saveCloseFields(day.id, form);
    } catch (err) {
      showError(err);
      setSaving(false);
      return;
    }
    onSaved(saved);
    try {
      onClosed(await closeVehicleDay(day.id));
    } catch (err) {
      showError(err, "الأرقام اتحفظت، بس اليومية لسه مفتوحة: ");
      setSaving(false);
    }
  }

  function renderBox() {
    if (cash.loading) return <Input label="الخزنة اللي استلمت" value="جارٍ التحميل..." readOnly />;
    if (cash.error) {
      return <Input label="الخزنة اللي استلمت" value="خزنة الفرع" readOnly error={errors.cashAccountId} />;
    }
    return (
      <Select
        label="الخزنة اللي استلمت"
        value={form.cashAccountId}
        onChange={(event) => change({ cashAccountId: event.target.value })}
        options={boxes}
        placeholder="خزنة الفرع (تلقائي)"
        error={errors.cashAccountId}
        disabled={saving}
      />
    );
  }

  function renderForm() {
    return (
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-4">
        {topError && <Alert type="error">{topError}</Alert>}
        <div className="rounded-lg border border-primary bg-primary-soft p-4">
          <p className="text-sm font-semibold text-primary">المفروض معاه</p>
          <p dir="ltr" className="text-end text-2xl font-bold text-primary">
            {formatMoney(expected)}
          </p>
          <p className="text-xs text-slate-600">رصيد العهدة لحد تاريخ اليومية: العهدة بترجع صفر بعد القفل.</p>
        </div>
        <div>
          <Input
            label="سلّم كام؟"
            required
            value={form.handedAmount}
            onChange={(event) => change({ handedAmount: event.target.value })}
            inputMode="decimal"
            dir="ltr"
            readOnly={negative}
            error={errors.handedAmount}
            disabled={saving}
          />
          {negative && (
            <p className="mt-1 text-sm text-amber-700">
              العهدة بالسالب: السواق دفع <span dir="ltr">{formatMoney(Math.abs(Number(expected)))}</span> من جيبه، وهيترد
              للسواق من الخزنة.
            </p>
          )}
        </div>
        <ShortagePreview preview={preview} />
        {showGoods && (
          <div>
            <Input
              label="عجز بضاعة على السواق"
              value={form.goodsShortageAmount}
              onChange={(event) => change({ goodsShortageAmount: event.target.value })}
              inputMode="decimal"
              dir="ltr"
              error={errors.goodsShortageAmount}
              disabled={saving}
            />
            <p className="mt-1 text-xs text-slate-500">
              الجرد لقى فرق في البضاعة. سيبها 0 لو الشركة هتشيل الخسارة، أو اكتب المبلغ اللي هيتسجل على السواق.
            </p>
          </div>
        )}
        {renderBox()}
        <Input
          label="عداد آخر اليوم (كم)"
          value={form.odometerEnd}
          onChange={(event) => change({ odometerEnd: event.target.value })}
          inputMode="numeric"
          dir="ltr"
          error={errors.odometerEnd}
          disabled={saving}
        />
      </form>
    );
  }

  function renderConfirm() {
    return (
      <div className="grid gap-3">
        {topError && <Alert type="error">{topError}</Alert>}
        <p className="font-semibold text-slate-900">قفل اليومية هيعمل قيد التسوية. متأكد؟</p>
        <ul className="list-disc space-y-1 ps-5 text-sm text-slate-700">
          <li>
            عهدة العربية بترجع صفر: <span dir="ltr">{formatMoney(expected)}</span> بتخرج منها.
          </li>
          {Number(form.handedAmount) > 0 && (
            <li>
              <span dir="ltr">{formatMoney(form.handedAmount)}</span> بتدخل{" "}
              {boxes.find((box) => box.value === form.cashAccountId)?.label ?? "خزنة الفرع"}.
            </li>
          )}
          {preview?.kind === "shortage" && (
            <li className="text-red-700">
              عجز <span dir="ltr">{preview.text}</span> بيتسجل على السواق.
            </li>
          )}
          {preview?.kind === "excess" && (
            <li>
              زيادة <span dir="ltr">{preview.text}</span> بتتسجل في فروق العهد.
            </li>
          )}
          {Number(form.goodsShortageAmount) > 0 && (
            <li className="text-red-700">
              عجز بضاعة <span dir="ltr">{formatMoney(form.goodsShortageAmount)}</span> بيتسجل على السواق.
            </li>
          )}
        </ul>
        <p className="text-xs text-slate-500">بعد القفل مش هتقدر تعدّل اليومية؛ تقدر تلغيها بس لو هي آخر يومية مقفولة للعربية.</p>
      </div>
    );
  }

  return (
    <Modal
      open
      title={`قفل اليومية ${day.code}`}
      onClose={onClose}
      dirty={dirty}
      // The confirm view has its own «رجوع» (back to the numbers, no question); X / Escape still ask.
      cancelLabel={confirming ? undefined : "إلغاء"}
      closeDisabled={saving}
      footer={
        confirming ? (
          <>
            <Button onClick={handleClose} loading={saving}>
              قفل اليومية
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)} disabled={saving}>
              رجوع
            </Button>
          </>
        ) : (
          <Button type="submit" form={FORM_ID}>
            قفل اليومية
          </Button>
        )
      }
    >
      {confirming ? renderConfirm() : renderForm()}
    </Modal>
  );
}

export default CloseDayModal;
