// "فتح جرد جديد" (stock-counts.txt 1): تاريخ الجرد* (today) · المخزن* · ملاحظات. The SERVER makes the sheet: one line per
// product of the warehouse with its quantity now. No stock changes until the count is posted.
// Choosing a warehouse that already has a DRAFT count shows an amber note with a link to it (opening is still allowed).
//
// Usage (StockCounts):
//   {openModal && <OpenCountModal warehouseOptions={...} onClose={...} onOpened={(count) => ...} onRefreshLists={refresh} />}
// Errors: BAD_REQUEST warehouseId = nothing to count in that warehouse (said HERE: the shared CODE_FIELD_AR text of
// that pair is the invoices' "same branch"); DOES_NOT_EXIST warehouseId → the choice is cleared + the lists reload.
// Branch scope (Week 5): warehouseOptions = the user's branch only (StockCounts); FORBIDDEN warehouseId (another branch)
// under the field; a scoped user whose account has no branch can't open a count (amber alert, button disabled).
import { useState } from "react";
import { Link } from "react-router-dom";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import DateInput from "../../../components/ui/DateInput";
import Modal from "../../../components/ui/Modal";
import Select from "../../../components/ui/Select";
import Textarea from "../../../components/ui/Textarea";
import useLoadData from "../../../hooks/useLoadData";
import useSessionUser from "../../../hooks/useSessionUser";
import { NO_BRANCH_TEXT, isScopedWithoutBranch } from "../../../utils/branchScope";
import { todayDay } from "../../../utils/dates";
import { getErrorMessage } from "../../../utils/errors";
import { NOTES_MAX } from "../countForm";
import { getDraftCounts, openStockCount } from "../stockCountsApi";

const FORM_ID = "open-count-form";
const NO_STOCK_MESSAGE = "لا توجد أصناف في هذا المخزن للجرد";

function OpenCountModal({ warehouseOptions, onClose, onOpened, onRefreshLists }) {
  const noBranch = isScopedWithoutBranch(useSessionUser());
  const [initialDate] = useState(todayDay);
  const [form, setForm] = useState({ countDate: initialDate, warehouseId: "", notes: "" });
  const [dateInvalid, setDateInvalid] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // The open DRAFT counts of the chosen warehouse (a hint only: a failure shows nothing).
  const { data: drafts } = useLoadData(
    async () => (form.warehouseId ? getDraftCounts(form.warehouseId) : []),
    [form.warehouseId],
  );
  const openDraft = drafts?.[0] ?? null;

  const dirty = form.countDate !== initialDate || form.warehouseId !== "" || form.notes !== "" || dateInvalid;

  function change(changes) {
    setForm({ ...form, ...changes });
    const cleared = { ...fieldErrors };
    for (const key of Object.keys(changes)) delete cleared[key];
    setFieldErrors(cleared);
  }

  function validate() {
    const errors = {};
    if (dateInvalid) errors.countDate = "تاريخ غير صحيح";
    else if (!form.countDate) errors.countDate = "تاريخ الجرد مطلوب";
    if (!form.warehouseId) errors.warehouseId = "اختر المخزن";
    if (form.notes.trim().length > NOTES_MAX) errors.notes = `الحد الأقصى ${NOTES_MAX} حرف`;
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");
    if (!validate()) return;

    setSaving(true);
    try {
      onOpened(await openStockCount(form));
    } catch (err) {
      setSaving(false);
      const { code, field } = err.response?.data || {};
      if (code === "BAD_REQUEST" && field === "warehouseId") {
        setFieldErrors({ warehouseId: NO_STOCK_MESSAGE });
        return;
      }
      if (code === "FORBIDDEN" && field === "warehouseId") {
        setFieldErrors({ warehouseId: getErrorMessage(err) });
        return;
      }
      setFormError(getErrorMessage(err));
      // The chosen warehouse was deleted meanwhile: clear it and reload the list (it leaves the Select).
      if (code === "DOES_NOT_EXIST" && field === "warehouseId") {
        setForm({ ...form, warehouseId: "" });
        onRefreshLists();
      }
    }
  }

  return (
    <Modal
      open
      title="فتح جرد جديد"
      onClose={onClose}
      dirty={dirty}
      cancelLabel="إلغاء"
      closeDisabled={saving}
      footer={
        <Button type="submit" form={FORM_ID} loading={saving} disabled={noBranch}>
          فتح الجرد
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-4">
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
          سيتم إنشاء ورقة جرد فيها كل أصناف المخزن وكمياتها الحالية في البرنامج. لا يتغير أي رصيد حتى الترحيل.
        </p>
        {noBranch && <Alert type="warning">{NO_BRANCH_TEXT}</Alert>}
        {formError && <Alert type="error">{formError}</Alert>}

        <DateInput
          label="تاريخ الجرد"
          required
          value={form.countDate}
          onChange={(value, { invalid }) => {
            change({ countDate: value });
            setDateInvalid(invalid);
          }}
          error={fieldErrors.countDate}
          disabled={saving}
        />

        <Select
          label="المخزن"
          required
          value={form.warehouseId}
          onChange={(event) => change({ warehouseId: event.target.value })}
          options={warehouseOptions}
          placeholder="اختر المخزن"
          error={fieldErrors.warehouseId}
          readOnly={saving}
        />

        {form.warehouseId && openDraft && (
          <Alert type="warning">
            يوجد جرد مسودة مفتوح لهذا المخزن:{" "}
            <Link to={`/stock-counts/${openDraft.id}`} dir="ltr" className="font-medium underline">
              {openDraft.code}
            </Link>{" "}
            — يمكنك إكماله بدل فتح جرد جديد
          </Alert>
        )}

        <Textarea
          label="ملاحظات"
          value={form.notes}
          onChange={(event) => change({ notes: event.target.value })}
          rows={2}
          maxLength={NOTES_MAX}
          error={fieldErrors.notes}
          readOnly={saving}
        />
      </form>
    </Modal>
  );
}

export default OpenCountModal;
