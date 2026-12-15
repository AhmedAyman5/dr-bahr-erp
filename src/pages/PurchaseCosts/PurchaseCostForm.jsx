// New / edit purchase cost: /purchase-costs/new and /purchase-costs/:id/edit (purchase-costs.create).
// A FULL PAGE like the vehicle expenses: this file loads the data and shows the page states; the form itself is
// components/PurchaseCostEditor (it starts from the loaded data).
// New: ?invoice=<id> (a purchase invoice's «إضافة مصاريف») chooses that invoice and LOCKS it.
// Edit: only a DRAFT; another status → a message + "عرض التفاصيل"; an unknown / deleted id → the not-found state.
// Lists (week10flow §8): «اتدفع من» = GET /accounts/cash only with accounts.view or receipt- / payment-vouchers.create,
// «المورد» = GET /supplier only with suppliers.view (else null: the field is shown read only with the reason).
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
import { NOT_FOUND_TEXT } from "./costForm";
import { getCashAccounts, getPurchaseCost, getSuppliers } from "./purchaseCostsApi";
import PurchaseCostEditor from "./components/PurchaseCostEditor";

async function loadCost(id) {
  try {
    return await getPurchaseCost(id);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

async function loadFormData(id, canListCash, canListSuppliers) {
  const [cashAccounts, suppliers, cost] = await Promise.all([
    canListCash ? getCashAccounts() : null,
    canListSuppliers ? getSuppliers() : null,
    id ? loadCost(id) : null,
  ]);
  return { lists: { cashAccounts, suppliers }, cost };
}

function PurchaseCostForm() {
  const user = useSessionUser();
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [searchParams] = useSearchParams();
  const [lockedInvoiceId] = useState(() => (isEdit ? "" : searchParams.get("invoice") || ""));
  const canListCash =
    hasPermission(user, "accounts.view") ||
    hasPermission(user, "receipt-vouchers.create") ||
    hasPermission(user, "payment-vouchers.create");
  const canListSuppliers = hasPermission(user, "suppliers.view");
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(
    () => loadFormData(id, canListCash, canListSuppliers),
    [id ?? "", canListCash, canListSuppliers],
  );
  const cost = data?.cost ?? null;
  const ready = !loading && !error && data;

  const title =
    isEdit && ready && cost ? (
      <span className="inline-flex flex-wrap items-center gap-3">
        <span>
          تعديل مصاريف الشراء <span dir="ltr">{cost.code}</span>
        </span>
        <StatusBadge status={cost.status} />
      </span>
    ) : isEdit ? (
      "تعديل مصاريف الشراء"
    ) : (
      "مصاريف شراء جديدة"
    );
  const back =
    isEdit && cost
      ? { to: `/purchase-costs/${cost.id}`, label: cost.code }
      : lockedInvoiceId
        ? { to: `/purchase-invoices/${lockedInvoiceId}`, label: "فاتورة الشراء" }
        : { to: "/purchase-costs", label: "مصاريف الشراء" };

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (isEdit && !cost) {
      return (
        <EmptyState
          message={NOT_FOUND_TEXT}
          action={
            <Button to="/purchase-costs" variant="secondary">
              العودة إلى مصاريف الشراء
            </Button>
          }
        />
      );
    }
    if (isEdit && cost.status !== "DRAFT") {
      return (
        <EmptyState
          message={`لا يمكن تعديل مصاريف شراء حالتها «${getLabel(DOCUMENT_STATUSES, cost.status)}»`}
          action={
            <Button to={`/purchase-costs/${cost.id}`} variant="secondary">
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
        <PurchaseCostEditor
          key={id ?? "new"}
          cost={cost}
          lists={data.lists}
          lockedInvoiceId={lockedInvoiceId}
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

export default PurchaseCostForm;
