// The receive / edit form of a maintenance order as a full page (fields: MaintenanceFields, a sticky save bar).
// Rendered by MaintenanceOrderForm once its data is loaded, so the form state starts from it.
// - «فاتورة البيع» (optional, sales-invoices.view) = the POSTED invoices of the chosen customer; once one is chosen
//   it is loaded to check that the device is on it (else an error under the field, nothing sent). The warranty is
//   worked out by the server from it: never sent.
// - «الفني» = the employees of the order's branch (employees.view or users.manage; without them the field is hidden
//   and not sent).
// - Edit: the branch never changes; customer / device / invoice / received date are locked once the order left
//   «تم الاستلام» (the server refuses a change: 409) and are not sent then.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import FormSaveBar from "../../../components/documents/FormSaveBar";
import SaveErrorAlert from "../../../components/documents/SaveErrorAlert";
import UnsavedChangesDialog from "../../../components/ui/UnsavedChangesDialog";
import useLoadData from "../../../hooks/useLoadData";
import useSessionUser from "../../../hooks/useSessionUser";
import useUnsavedChanges from "../../../hooks/useUnsavedChanges";
import { isNotFoundError } from "../../../utils/errors";
import { formatDay } from "../../../utils/format";
import { hasPermission } from "../../../utils/permissions";
import { getMaintenanceErrorMessage } from "../maintenanceErrors";
import { getInitialForm, isFormDirty, validateForm } from "../maintenanceHelpers";
import {
  createMaintenanceOrder,
  getBranchEmployees,
  getCustomerInvoices,
  getSalesInvoice,
  updateMaintenanceOrder,
} from "../maintenanceOrdersApi";
import MaintenanceFields from "./MaintenanceFields";

const FORM_ID = "maintenance-order-form";
const CHECK_FIELDS = "راجع الحقول المحددة باللون الأحمر";
const LIST_LINK = "/maintenance-orders";
// A choice that no longer exists (DOES_NOT_EXIST on its field): what to clear.
const CLEAR_ON_MISSING = {
  branchId: { branchId: "", technicianId: "" },
  customerId: { customerId: "", salesInvoiceId: "" },
  productId: { productId: "" },
  salesInvoiceId: { salesInvoiceId: "" },
  technicianId: { technicianId: "" },
};

// The chosen invoice with its lines, or null (none / deleted / refused: no check, the server decides).
async function loadInvoice(id) {
  if (!id) return null;
  try {
    return await getSalesInvoice(id);
  } catch (err) {
    if (isNotFoundError(err) || err?.response?.status === 403) return null;
    throw err;
  }
}

// lists = { branches (scoped), customers, products }
function MaintenanceEditor({ order, lists, onRefreshLists }) {
  const navigate = useNavigate();
  const user = useSessionUser();
  const isEdit = Boolean(order);
  const canListEmployees = hasPermission(user, "employees.view") || hasPermission(user, "users.manage");
  const canListInvoices = hasPermission(user, "sales-invoices.view");
  // customer / device / invoice / received date: editable on a new order and while RECEIVED.
  const locked = isEdit && order.status !== "RECEIVED";

  const [initialForm] = useState(() => getInitialForm(order, lists.branches));
  const [form, setForm] = useState(initialForm);
  const [invalid, setInvalid] = useState({ receivedDate: false, expectedDate: false });
  const [errors, setErrors] = useState({});
  const [topError, setTopError] = useState("");
  const [statusBlocked, setStatusBlocked] = useState(false); // INVALID_STATUS: link to the details
  const [saving, setSaving] = useState(false);

  const employees = useLoadData(
    () => (form.branchId && canListEmployees ? getBranchEmployees(form.branchId) : []),
    [form.branchId, canListEmployees],
  );
  const invoiceList = useLoadData(
    () => (form.customerId && canListInvoices && !locked ? getCustomerInvoices(form.customerId) : []),
    [form.customerId, canListInvoices, locked],
  );
  const chosenInvoice = useLoadData(
    () => (canListInvoices && !locked ? loadInvoice(form.salesInvoiceId) : null),
    [form.salesInvoiceId, canListInvoices, locked],
  );
  const invoice = chosenInvoice.loading ? null : chosenInvoice.data;
  const notOnInvoice =
    Boolean(invoice && form.productId) && !invoice.lines.some((line) => line.productId === form.productId);

  const dirty = isFormDirty(form, initialForm) || invalid.receivedDate || invalid.expectedDate;
  const guard = useUnsavedChanges(dirty);
  const detailsLink = isEdit ? `${LIST_LINK}/${order.id}` : null;

  // A changed field loses its error; a new branch clears the technician, a new customer the invoice.
  function change(changes) {
    const next = { ...changes };
    if ("branchId" in changes && changes.branchId !== form.branchId) next.technicianId = "";
    if ("customerId" in changes && changes.customerId !== form.customerId) next.salesInvoiceId = "";
    setForm({ ...form, ...next });
    const cleared = { ...errors };
    for (const key of Object.keys(next)) delete cleared[key];
    // The invoice check depends on the device and the customer too.
    if ("productId" in next || "customerId" in next) delete cleared.salesInvoiceId;
    setErrors(cleared);
  }

  function changeDate(key, value, { invalid: isInvalid }) {
    change({ [key]: value });
    setInvalid({ ...invalid, [key]: isInvalid });
  }

  function handleSaveError(err) {
    const message = getMaintenanceErrorMessage(err, { action: "save" });
    setTopError(message);
    const { code, field } = err.response?.data || {};
    if (code === "INVALID_STATUS") {
      setStatusBlocked(true);
      return;
    }
    if (field && field in initialForm) setErrors({ ...errors, [field]: message });
    if (code === "DOES_NOT_EXIST" && CLEAR_ON_MISSING[field]) {
      setForm({ ...form, ...CLEAR_ON_MISSING[field] });
      onRefreshLists();
      if (field === "salesInvoiceId") invoiceList.refresh();
      if (field === "technicianId") employees.refresh();
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setTopError("");
    setStatusBlocked(false);
    const result = validateForm(form, invalid, notOnInvoice);
    setErrors(result.errors);
    if (!result.ok) {
      setTopError(CHECK_FIELDS);
      return;
    }

    setSaving(true);
    const options = { sendTechnician: canListEmployees };
    try {
      const saved = isEdit
        ? await updateMaintenanceOrder(order, form, options)
        : await createMaintenanceOrder(form, options);
      const warranty = saved.underWarranty ? `في الضمان لحد ${formatDay(saved.warrantyUntil)}` : "برا الضمان";
      const successMessage = isEdit
        ? `تم حفظ تعديلات الأمر ${saved.code} — ${warranty}`
        : `تم استلام الجهاز في الأمر ${saved.code} — ${warranty}`;
      // Saved: leave without the unsaved-changes question.
      guard.allowNavigation();
      navigate(`${LIST_LINK}/${saved.id}`, { state: { successMessage } });
    } catch (err) {
      handleSaveError(err);
      setSaving(false);
    }
  }

  return (
    <form id={FORM_ID} onSubmit={handleSubmit} noValidate>
      <SaveErrorAlert message={topError} detailsLink={statusBlocked ? detailsLink : null} />

      <MaintenanceFields
        form={form}
        errors={errors}
        lists={lists}
        order={order}
        locked={locked}
        disabled={saving}
        employees={canListEmployees ? employees : null}
        invoiceList={canListInvoices ? invoiceList : null}
        notOnInvoice={notOnInvoice}
        onChange={change}
        onDateChange={changeDate}
      />

      <FormSaveBar
        saving={saving}
        saveDisabled={chosenInvoice.loading}
        onCancel={() => navigate(detailsLink ?? LIST_LINK)}
      />

      <UnsavedChangesDialog guard={guard} />
    </form>
  );
}

export default MaintenanceEditor;
