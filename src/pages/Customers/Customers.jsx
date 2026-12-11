// Customers (العملاء) — list + add / edit / delete. Same structure as pages/Branches.
import { useState } from "react";
import { FileText, HandCoins, Pencil, Plus, Trash2 } from "lucide-react";
import AuditLogButton from "../../components/documents/AuditLogButton";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import BalanceCell from "../../components/ui/BalanceCell";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import DataTable from "../../components/ui/DataTable";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import SearchInput from "../../components/ui/SearchInput";
import StackedCell from "../../components/ui/StackedCell";
import useAutoHideMessage from "../../hooks/useAutoHideMessage";
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { canOpenAnyPage } from "../../routes/pagePermissions";
import { getErrorMessage } from "../../utils/errors";
import { formatMoney } from "../../utils/format";
import { getBalanceSide } from "../../utils/labels";
import { hasPermission } from "../../utils/permissions";
import { deleteCustomer, getCustomers } from "./customersApi";
import CustomerFormModal from "./components/CustomerFormModal";

// dir="ltr" keeps numbers the right way round in RTL.
// The opening balance shows the amount + "مدين" / "دائن" and its meaning (see BalanceCell).
const COLUMNS = [
  { key: "code", label: "الكود" },
  // The phone is stacked under the name and a long name (and the "الحد الائتماني" header) wraps: with the 5 row
  // actions the table must still fit 1280px.
  {
    key: "name",
    label: "الاسم / الهاتف",
    render: (row) => (
      <StackedCell
        main={<span className="block max-w-40 whitespace-normal">{row.name}</span>}
        sub={row.phone && <span dir="ltr">{row.phone}</span>}
      />
    ),
  },
  {
    key: "creditLimit",
    label: <span className="block max-w-16 whitespace-normal">الحد الائتماني</span>,
    render: (row) => <span dir="ltr">{formatMoney(row.creditLimit)}</span>,
  },
  {
    key: "openingBalance",
    label: "الرصيد الافتتاحي",
    render: (row) => <BalanceCell value={row.openingBalance} party="customer" />,
  },
  // Week 4: the current balance (server-computed, 2 decimals). Keep it LAST (e2e uses column indexes).
  { key: "balance", label: "الرصيد", render: (row) => <BalanceCell value={row.balance} party="customer" /> },
];

// Case-insensitive search in name, code, phone and tax number.
function matchesSearch(customer, search) {
  const text = search.trim().toLowerCase();
  if (!text) return true;
  return [customer.name, customer.code, customer.phone, customer.taxNumber].some((value) =>
    (value || "").toLowerCase().includes(text),
  );
}

// A customer used by sales invoices or vouchers can't be deleted (400 BAD_REQUEST, field null). Reading `message`
// is allowed here only: Mazen confirmed these "in use" texts are stable (2026-11-29); the number in them changes.
// A balance that is not 0 (field "id"): the sentence is built from the ROW (never from the message).
// Week 8 (FRONTEND_WEEK8_READ_FIRST 0.10): field "id" can also be "Customer is used by N open maintenance order(s)…"
// (a device of theirs is still with us; checked by the server BEFORE the balance): told apart by that stable text.
function getDeleteErrorMessage(err, customer) {
  const { code, field, message } = err.response?.data || {};
  if (code === "BAD_REQUEST" && String(message).includes("maintenance order")) {
    return "مينفعش تمسح العميل: عليه أوامر صيانة مفتوحة";
  }
  if (code === "BAD_REQUEST" && field === "id") {
    const side = getBalanceSide(customer.balance, "customer")?.label ?? "";
    const amount = formatMoney(Math.abs(Number(customer.balance)));
    return `لا يمكن حذف العميل لأن رصيده ${amount} ${side} وليس صفرًا، سوِّ الرصيد أولًا`;
  }
  if (code === "BAD_REQUEST" && String(message).includes("sales invoice")) {
    return "لا يمكن حذف العميل لأن عليه فواتير بيع";
  }
  if (code === "BAD_REQUEST" && String(message).includes("voucher")) {
    return "لا يمكن حذف العميل لأن عليه سندات قبض / صرف";
  }
  return getErrorMessage(err);
}

function Customers() {
  // List: loaded on mount. reload() = retry (shows LoadingState), refresh() = silent (after add / edit / delete).
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(getCustomers);
  const customers = data ?? [];

  // Week 5: add / edit / delete need customers.manage; the link buttons (كشف حساب, سند قبض, السجل) hide
  // themselves when their page is refused (Button `to`). No row action left (e.g. عرض فقط) → no actions column.
  const user = useSessionUser();
  const canManage = hasPermission(user, "customers.manage");
  const hasRowActions =
    canManage || canOpenAnyPage(user, ["/customers/x/statement", "/receipt-vouchers/new", "/audit-logs"]);
  const [search, setSearch] = useState("");

  // Messages after an action (the success message hides by itself)
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useAutoHideMessage();
  const [actionError, setActionError] = useState("");

  // Add / edit form: customerToEdit = null → add mode
  const [formOpen, setFormOpen] = useState(false);
  const [customerToEdit, setCustomerToEdit] = useState(null);

  // Delete
  const [customerToDelete, setCustomerToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  function showSuccess(message) {
    setActionError("");
    showSuccessMessage(message);
  }

  function openAdd() {
    setCustomerToEdit(null);
    setFormOpen(true);
  }

  function openEdit(customer) {
    setCustomerToEdit(customer);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setCustomerToEdit(null);
  }

  function handleSaved(message) {
    closeForm();
    showSuccess(message);
    refresh();
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteCustomer(customerToDelete.id);
      showSuccess("تم حذف العميل بنجاح");
    } catch (err) {
      hideSuccessMessage();
      setActionError(getDeleteErrorMessage(err, customerToDelete));
    } finally {
      setDeleting(false);
      setCustomerToDelete(null);
    }
    refresh();
  }

  const filteredCustomers = customers.filter((customer) => matchesSearch(customer, search));

  // كشف حساب · سند · تعديل · السجل · حذف (the links hide themselves when their page is refused).
  function renderRowActions(customer) {
    return (
      <>
        <Button
          variant="ghost"
          size="icon"
          to={`/customers/${customer.id}/statement`}
          title="كشف حساب"
          aria-label={`كشف حساب ${customer.name}`}
        >
          <FileText size={16} />
        </Button>
        {/* A new receipt voucher (سند قبض) with this customer chosen. */}
        <Button
          variant="ghost"
          size="icon"
          to={`/receipt-vouchers/new?customer=${customer.id}`}
          title="سند قبض"
          aria-label={`سند قبض من ${customer.name}`}
        >
          <HandCoins size={16} />
        </Button>
        {canManage && (
          <Button
            variant="ghost"
            size="icon"
            title="تعديل"
            aria-label={`تعديل ${customer.name}`}
            onClick={() => openEdit(customer)}
          >
            <Pencil size={16} />
          </Button>
        )}
        <AuditLogButton entityType="Customer" record={customer} icon label={`السجل — ${customer.name}`} />
        {canManage && (
          <Button
            variant="danger-ghost"
            size="icon"
            title="حذف"
            aria-label={`حذف ${customer.name}`}
            onClick={() => setCustomerToDelete(customer)}
          >
            <Trash2 size={16} />
          </Button>
        )}
      </>
    );
  }

  function renderContent() {
    if (loading) return <LoadingState message="جارٍ تحميل العملاء..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (customers.length === 0) {
      return (
        <EmptyState
          message="لا يوجد عملاء بعد"
          action={
            canManage && (
              <Button onClick={openAdd}>
                <Plus size={18} />
                إضافة عميل
              </Button>
            )
          }
        />
      );
    }

    return (
      <>
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="ابحث بالاسم أو الكود أو الهاتف أو الرقم الضريبي"
          />
          <span className="text-sm text-slate-500">عدد العملاء: {filteredCustomers.length}</span>
        </div>

        {filteredCustomers.length === 0 ? (
          <EmptyState message="لا توجد نتائج مطابقة للبحث" />
        ) : (
          <DataTable
            columns={COLUMNS}
            rows={filteredCustomers}
            renderActions={hasRowActions ? renderRowActions : undefined}
          />
        )}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="العملاء"
        subtitle="بيانات العملاء والحدود الائتمانية"
        action={
          canManage && (
            <Button onClick={openAdd}>
              <Plus size={18} />
              إضافة عميل
            </Button>
          )
        }
      />

      {successMessage && (
        <Alert type="success" className="mb-4" onClose={hideSuccessMessage}>
          {successMessage}
        </Alert>
      )}
      {actionError && (
        <Alert type="error" className="mb-4" onClose={() => setActionError("")}>
          {actionError}
        </Alert>
      )}
      {refreshError && (
        <Alert type="error" className="mb-4">
          {refreshError}
        </Alert>
      )}

      {renderContent()}

      {formOpen && <CustomerFormModal customer={customerToEdit} onClose={closeForm} onSaved={handleSaved} />}

      <ConfirmDialog
        open={Boolean(customerToDelete)}
        title="حذف العميل"
        message={`هل أنت متأكد من حذف العميل "${customerToDelete?.name}"؟`}
        confirmLabel="حذف العميل"
        onConfirm={handleDelete}
        onCancel={() => setCustomerToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}

export default Customers;
