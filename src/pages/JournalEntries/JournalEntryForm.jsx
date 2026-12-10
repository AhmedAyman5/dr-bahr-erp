// New / edit MANUAL journal entry (قيد يدوي): /journal-entries/new and /journal-entries/:id/edit.
// A FULL PAGE (many lines). This file loads the data and shows the page states; the form itself is
// components/EntryEditor (it starts from the loaded data).
//
// Edit: only a MANUAL entry in DRAFT (week4flow §6.1). An automatic entry or another status → a message +
// "عرض التفاصيل"; an unknown / deleted id → "القيد غير موجود أو محذوف".
import { useParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import StatusBadge from "../../components/ui/StatusBadge";
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { INVENTORY_ACCOUNT_ID } from "../../utils/accounts";
import { scopeFormLists } from "../../utils/branchScope";
import { hasPermission } from "../../utils/permissions";
import { isNotFoundError } from "../../utils/errors";
import { DOCUMENT_STATUSES, getLabel } from "../../utils/labels";
import {
  getBranches,
  getCustomers,
  getEmployees,
  getEntry,
  getLeafAccounts,
  getSuppliers,
  getVehicles,
} from "./journalEntriesApi";
import EntryEditor from "./components/EntryEditor";

const LIST_LINK = "/journal-entries";

// The entry, or null when it does not exist (404): the page shows "not found" instead of an error.
async function loadEntry(id) {
  try {
    return await getEntry(id);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

// Everything the form needs, in one request round. 1104 المخزون is never offered (a manual entry can't use it).
// Week 7: the employees (1107 lines) only with employees.view or users.manage (else none); the vehicles (expense
// lines) only with vehicles.view (else null = «العربية» is hidden, a saved one is kept and shown as text).
async function loadFormData(id, { canListEmployees, canListVehicles }) {
  const [accounts, customers, suppliers, branches, employees, vehicles, entry] = await Promise.all([
    getLeafAccounts(),
    getCustomers(),
    getSuppliers(),
    getBranches(),
    canListEmployees ? getEmployees() : [],
    canListVehicles ? getVehicles() : null,
    id ? loadEntry(id) : null,
  ]);
  const usable = accounts.filter((account) => account.id !== INVENTORY_ACCOUNT_ID);
  return { lists: { accounts: usable, customers, suppliers, branches, employees, vehicles }, entry };
}

function JournalEntryForm() {
  // Branch scope (Week 5): the branch OPTIONS of a scoped user = his branch only.
  const user = useSessionUser();
  const { id } = useParams();
  const isEdit = Boolean(id);
  const canListEmployees = hasPermission(user, "employees.view") || hasPermission(user, "users.manage");
  const canListVehicles = hasPermission(user, "vehicles.view");
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(
    () => loadFormData(id, { canListEmployees, canListVehicles }),
    [id ?? "", canListEmployees, canListVehicles],
  );
  const entry = data?.entry ?? null;
  const ready = !loading && !error && data;

  const title =
    isEdit && ready && entry ? (
      <span className="inline-flex flex-wrap items-center gap-3">
        <span>
          تعديل القيد اليدوي <span dir="ltr">{entry.code}</span>
        </span>
        <StatusBadge status={entry.status} />
      </span>
    ) : isEdit ? (
      "تعديل القيد اليدوي"
    ) : (
      "قيد يدوي جديد"
    );
  const back =
    isEdit && entry ? { to: `${LIST_LINK}/${entry.id}`, label: `القيد ${entry.code}` } : { to: LIST_LINK, label: "القيود اليومية" };

  function renderBlocked(message) {
    return (
      <EmptyState
        message={message}
        action={
          <Button to={`${LIST_LINK}/${entry.id}`} variant="secondary">
            عرض التفاصيل
          </Button>
        }
      />
    );
  }

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (isEdit && !entry) {
      return (
        <EmptyState
          message="القيد غير موجود أو محذوف"
          action={
            <Button to={LIST_LINK} variant="secondary">
              العودة إلى القيود اليومية
            </Button>
          }
        />
      );
    }
    if (isEdit && entry.sourceType !== "MANUAL") {
      return renderBlocked("هذا قيد آلي ولا يمكن تعديله؛ لإلغائه ألغِ المستند نفسه");
    }
    if (isEdit && entry.status !== "DRAFT") {
      return renderBlocked(`لا يمكن تعديل قيد بحالة «${getLabel(DOCUMENT_STATUSES, entry.status)}»`);
    }
    return (
      <>
        {refreshError && (
          <Alert type="error" className="mb-4">
            {refreshError}
          </Alert>
        )}
        <EntryEditor key={id ?? "new"} entry={entry} lists={scopeFormLists(user, data.lists)} onRefreshLists={refresh} />
      </>
    );
  }

  return (
    <div>
      <PageHeader title={title} back={back} />
      {renderContent()}
    </div>
  );
}

export default JournalEntryForm;
