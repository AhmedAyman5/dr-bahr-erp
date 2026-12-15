// Suppliers (الموردين) — list + add / edit / delete. Same structure as pages/Branches.
import { useState } from "react";
import { Banknote, FileText, Pencil, Plus, Trash2 } from "lucide-react";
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
import { deleteSupplier, getSuppliers } from "./suppliersApi";
import SupplierFormModal from "./components/SupplierFormModal";

// dir="ltr" keeps phone numbers and emails the right way round in RTL.
// The opening balance shows the amount + "مدين" / "دائن" and its meaning (see BalanceCell).
// Secondary info is stacked (StackedCell) so the table fits: name / contact person · phone / email.
function renderContact(row) {
  if (!row.phone && !row.email) return "-";
  return (
    <StackedCell
      main={row.phone ? <span dir="ltr">{row.phone}</span> : "-"}
      sub={row.email && <span dir="ltr" className="block max-w-36 break-all">{row.email}</span>}
    />
  );
}

const COLUMNS = [
  { key: "code", label: "الكود" },
  // A long name (and e-mail) wraps: with the 5 row actions the table must still fit 1280px.
  {
    key: "name",
    label: "الاسم",
    render: (row) => (
      <StackedCell main={<span className="block max-w-32 whitespace-normal">{row.name}</span>} sub={row.contactPerson} />
    ),
  },
  { key: "contact", label: "الهاتف / البريد", render: renderContact },
  {
    key: "openingBalance",
    label: "الرصيد الافتتاحي",
    render: (row) => <BalanceCell value={row.openingBalance} party="supplier" />,
  },
  // Week 4: the current balance (server-computed, 2 decimals). Keep it LAST (e2e uses column indexes).
  { key: "balance", label: "الرصيد", render: (row) => <BalanceCell value={row.balance} party="supplier" /> },
];

// Delete refused (400 BAD_REQUEST). Field null = the supplier is used: reading `message` is allowed here only
// (Mazen: these "in use" texts are stable; the number in them changes). Field "id" = its balance is not 0:
// the sentence is built from the ROW (never from the message).
function getDeleteErrorMessage(err, supplier) {
  const { code, field, message } = err.response?.data || {};
  if (code !== "BAD_REQUEST") return getErrorMessage(err);
  if (field === "id") {
    const side = getBalanceSide(supplier.balance, "supplier")?.label ?? "";
    const amount = formatMoney(Math.abs(Number(supplier.balance)));
    return `لا يمكن حذف المورد لأن رصيده ${amount} ${side} وليس صفرًا، سوِّ الرصيد أولًا`;
  }
  const text = String(message);
  // Week 7 (0.11): "Supplier is used by N vehicle expense(s) and cannot be deleted" (a stable text too).
  if (text.includes("vehicle expense")) return "لا يمكن حذف المورد لأن عليه مصروفات عربيات";
  // Week 10 (0.5): "Supplier is used by N purchase cost(s) and cannot be deleted" (paid on credit to him).
  if (text.includes("purchase cost")) return "المورد عليه مصاريف شراء: مايتمسحش";
  if (text.includes("purchase invoice")) return "لا يمكن حذف المورد لأن عليه فواتير شراء";
  if (text.includes("purchase return")) return "لا يمكن حذف المورد لأن عليه مرتجعات شراء";
  if (text.includes("voucher")) return "لا يمكن حذف المورد لأن عليه سندات قبض / صرف";
  return getErrorMessage(err);
}

// Case-insensitive search in name, code, phone, contact person and email.
function matchesSearch(supplier, search) {
  const text = search.trim().toLowerCase();
  if (!text) return true;
  return [supplier.name, supplier.code, supplier.phone, supplier.contactPerson, supplier.email].some(
    (value) => (value || "").toLowerCase().includes(text),
  );
}

function Suppliers() {
  // List: loaded on mount. reload() = retry (shows LoadingState), refresh() = silent (after add / edit / delete).
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(getSuppliers);
  const suppliers = data ?? [];

  // Week 5: add / edit / delete need suppliers.manage; the link buttons (كشف حساب, سند صرف, السجل) hide
  // themselves when their page is refused (Button `to`). No row action left (e.g. عرض فقط) → no actions column.
  const user = useSessionUser();
  const canManage = hasPermission(user, "suppliers.manage");
  const hasRowActions =
    canManage || canOpenAnyPage(user, ["/suppliers/x/statement", "/payment-vouchers/new", "/audit-logs"]);
  const [search, setSearch] = useState("");

  // Messages after an action (the success message hides by itself)
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useAutoHideMessage();
  const [actionError, setActionError] = useState("");

  // Add / edit form: supplierToEdit = null → add mode
  const [formOpen, setFormOpen] = useState(false);
  const [supplierToEdit, setSupplierToEdit] = useState(null);

  // Delete
  const [supplierToDelete, setSupplierToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  function showSuccess(message) {
    setActionError("");
    showSuccessMessage(message);
  }

  function openAdd() {
    setSupplierToEdit(null);
    setFormOpen(true);
  }

  function openEdit(supplier) {
    setSupplierToEdit(supplier);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setSupplierToEdit(null);
  }

  function handleSaved(message) {
    closeForm();
    showSuccess(message);
    refresh();
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteSupplier(supplierToDelete.id);
      showSuccess("تم حذف المورد بنجاح");
    } catch (err) {
      hideSuccessMessage();
      setActionError(getDeleteErrorMessage(err, supplierToDelete));
    } finally {
      setDeleting(false);
      setSupplierToDelete(null);
    }
    refresh();
  }

  const filteredSuppliers = suppliers.filter((supplier) => matchesSearch(supplier, search));

  // كشف حساب · سند · تعديل · السجل · حذف (the links hide themselves when their page is refused).
  function renderRowActions(supplier) {
    return (
      <>
        <Button
          variant="ghost"
          size="icon"
          to={`/suppliers/${supplier.id}/statement`}
          title="كشف حساب"
          aria-label={`كشف حساب ${supplier.name}`}
        >
          <FileText size={16} />
        </Button>
        {/* A new payment voucher (سند صرف) with this supplier chosen. */}
        <Button
          variant="ghost"
          size="icon"
          to={`/payment-vouchers/new?supplier=${supplier.id}`}
          title="سند صرف"
          aria-label={`سند صرف إلى ${supplier.name}`}
        >
          <Banknote size={16} />
        </Button>
        {canManage && (
          <Button
            variant="ghost"
            size="icon"
            title="تعديل"
            aria-label={`تعديل ${supplier.name}`}
            onClick={() => openEdit(supplier)}
          >
            <Pencil size={16} />
          </Button>
        )}
        <AuditLogButton entityType="Supplier" record={supplier} icon label={`السجل — ${supplier.name}`} />
        {canManage && (
          <Button
            variant="danger-ghost"
            size="icon"
            title="حذف"
            aria-label={`حذف ${supplier.name}`}
            onClick={() => setSupplierToDelete(supplier)}
          >
            <Trash2 size={16} />
          </Button>
        )}
      </>
    );
  }

  function renderContent() {
    if (loading) return <LoadingState message="جارٍ تحميل الموردين..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (suppliers.length === 0) {
      return (
        <EmptyState
          message="لا يوجد موردين بعد"
          action={
            canManage && (
              <Button onClick={openAdd}>
                <Plus size={18} />
                إضافة مورد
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
            placeholder="ابحث بالاسم أو الكود أو الهاتف أو الشخص المسؤول أو البريد"
          />
          <span className="text-sm text-slate-500">عدد الموردين: {filteredSuppliers.length}</span>
        </div>

        {filteredSuppliers.length === 0 ? (
          <EmptyState message="لا توجد نتائج مطابقة للبحث" />
        ) : (
          <DataTable
            columns={COLUMNS}
            rows={filteredSuppliers}
            renderActions={hasRowActions ? renderRowActions : undefined}
          />
        )}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="الموردين"
        subtitle="بيانات الموردين والأرصدة الافتتاحية"
        action={
          canManage && (
            <Button onClick={openAdd}>
              <Plus size={18} />
              إضافة مورد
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

      {formOpen && <SupplierFormModal supplier={supplierToEdit} onClose={closeForm} onSaved={handleSaved} />}

      <ConfirmDialog
        open={Boolean(supplierToDelete)}
        title="حذف المورد"
        message={`هل أنت متأكد من حذف المورد "${supplierToDelete?.name}"؟`}
        confirmLabel="حذف المورد"
        onConfirm={handleDelete}
        onCancel={() => setSupplierToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}

export default Suppliers;
