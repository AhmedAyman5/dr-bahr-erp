// New / edit vehicle expense: /vehicle-expenses/new and /vehicle-expenses/:id/edit (vehicle-expenses.create).
// A FULL PAGE like the vouchers: this file loads the data and shows the page states; the form itself is
// components/VehicleExpenseEditor (it starts from the loaded data).
// New: ?vehicle=<id> (from a vehicle's details or a vehicle day) chooses that vehicle (+ its driver); a vehicle day's
// «بنزين» also sends ?type=FUEL&cash=<the van's custody>&date=<the day> (expenseForm.getInitialForm checks each one).
// Edit: only a DRAFT; another
// status → a message + "عرض التفاصيل"; an unknown / deleted id → "المصروف غير موجود أو محذوف".
// Lists (week7flow §8): the vehicles (vehicles.view) always; «اتدفع من» = GET /accounts/cash only with accounts.view
// or receipt- / payment-vouchers.create, «آجل على مورد» = GET /supplier only with suppliers.view (else null: the
// field is shown read only with the reason).
import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import StatusBadge from "../../components/ui/StatusBadge";
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { isNotFoundError } from "../../utils/errors";
import { DOCUMENT_STATUSES, getLabel } from "../../utils/labels";
import { hasPermission } from "../../utils/permissions";
import { getCashAccounts, getSuppliers, getVehicleExpense, getVehicles } from "./vehicleExpensesApi";
import VehicleExpenseEditor from "./components/VehicleExpenseEditor";

async function loadExpense(id) {
  try {
    return await getVehicleExpense(id);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

async function loadFormData(id, canListCash, canListSuppliers) {
  const [vehicles, cashAccounts, suppliers, expense] = await Promise.all([
    getVehicles(),
    canListCash ? getCashAccounts() : null,
    canListSuppliers ? getSuppliers() : null,
    id ? loadExpense(id) : null,
  ]);
  return { lists: { vehicles, cashAccounts, suppliers }, expense };
}

function VehicleExpenseForm() {
  const user = useSessionUser();
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [searchParams] = useSearchParams();
  const [prefill] = useState(() =>
    isEdit
      ? {}
      : {
          vehicleId: searchParams.get("vehicle") || "",
          type: searchParams.get("type") || "",
          cashAccountId: searchParams.get("cash") || "",
          date: searchParams.get("date") || "",
        },
  );
  const canListCash =
    hasPermission(user, "accounts.view") ||
    hasPermission(user, "receipt-vouchers.create") ||
    hasPermission(user, "payment-vouchers.create");
  const canListSuppliers = hasPermission(user, "suppliers.view");
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(
    () => loadFormData(id, canListCash, canListSuppliers),
    [id ?? "", canListCash, canListSuppliers],
  );
  const expense = data?.expense ?? null;
  const ready = !loading && !error && data;

  const title =
    isEdit && ready && expense ? (
      <span className="inline-flex flex-wrap items-center gap-3">
        <span>
          تعديل المصروف <span dir="ltr">{expense.code}</span>
        </span>
        <StatusBadge status={expense.status} />
      </span>
    ) : isEdit ? (
      "تعديل المصروف"
    ) : (
      "مصروف عربية جديد"
    );
  const back =
    isEdit && expense
      ? { to: `/vehicle-expenses/${expense.id}`, label: `المصروف ${expense.code}` }
      : { to: "/vehicle-expenses", label: "مصروفات العربيات" };

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (isEdit && !expense) {
      return (
        <EmptyState
          message="المصروف غير موجود أو محذوف"
          action={
            <Button to="/vehicle-expenses" variant="secondary">
              العودة إلى مصروفات العربيات
            </Button>
          }
        />
      );
    }
    if (isEdit && expense.status !== "DRAFT") {
      return (
        <EmptyState
          message={`لا يمكن تعديل مصروف حالته «${getLabel(DOCUMENT_STATUSES, expense.status)}»`}
          action={
            <Button to={`/vehicle-expenses/${expense.id}`} variant="secondary">
              عرض التفاصيل
            </Button>
          }
        />
      );
    }
    return (
      <>
        {refreshError && (
          <Alert type="error" className="mb-4">
            {refreshError}
          </Alert>
        )}
        <VehicleExpenseEditor
          key={id ?? "new"}
          expense={expense}
          lists={data.lists}
          prefill={prefill}
          onRefreshLists={refresh}
        />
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

export default VehicleExpenseForm;
