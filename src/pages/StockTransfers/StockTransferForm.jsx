// New / edit stock transfer (تحويل مخزني): /stock-transfers/new and /stock-transfers/:id/edit.
// A FULL PAGE (not a modal), like the invoice forms. This file loads the data and shows the page states; the form
// itself is components/TransferEditor (it starts from the loaded data).
//
// Edit: only a DRAFT transfer (week3flow §6.4); another status → a message + "عرض التفاصيل".
// An unknown / deleted id → "التحويل غير موجود أو محذوف".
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
import { loadLinesUnits } from "../../hooks/useProductUnits";
import { isNotFoundError } from "../../utils/errors";
import { DOCUMENT_STATUSES, getLabel } from "../../utils/labels";
import { getBranches, getInventories, getProductUnits, getProducts, getStockTransfer } from "./stockTransfersApi";
import { OTHER_BRANCH_TEXT, isOtherBranchTransfer } from "./transferActions";
import { EDITABLE_STATUSES } from "./transferForm";
import TransferEditor from "./components/TransferEditor";

const LIST_LINK = "/stock-transfers";

// The transfer, or null when it does not exist (404): the page shows "not found" instead of an error.
async function loadTransfer(id) {
  try {
    return await getStockTransfer(id);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

// Everything the form needs. Edit: also the units of every product already on the lines.
async function loadFormData(id) {
  const [inventories, branches, products, transfer] = await Promise.all([
    getInventories(),
    getBranches(),
    getProducts(),
    id ? loadTransfer(id) : null,
  ]);
  const units =
    transfer && EDITABLE_STATUSES.includes(transfer.status) ? await loadLinesUnits(transfer.lines, getProductUnits) : {};
  return { lists: { inventories, branches, products }, transfer, units };
}

function StockTransferForm() {
  const user = useSessionUser();
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(() => loadFormData(id), [id ?? ""]);
  const transfer = data?.transfer ?? null;
  const ready = !loading && !error && data;

  const title =
    isEdit && ready && transfer ? (
      <span className="inline-flex flex-wrap items-center gap-3">
        <span>
          تعديل التحويل المخزني <span dir="ltr">{transfer.code}</span>
        </span>
        <StatusBadge status={transfer.status} />
      </span>
    ) : isEdit ? (
      "تعديل التحويل المخزني"
    ) : (
      "تحويل مخزني جديد"
    );
  const back =
    isEdit && transfer
      ? { to: `/stock-transfers/${transfer.id}`, label: `التحويل ${transfer.code}` }
      : { to: LIST_LINK, label: "التحويلات المخزنية" };

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (isEdit && !transfer) {
      return (
        <EmptyState
          message="التحويل غير موجود أو محذوف"
          action={
            <Button to={LIST_LINK} variant="secondary">
              العودة إلى التحويلات المخزنية
            </Button>
          }
        />
      );
    }
    // Branch scope (Week 5): a transfer of another branch is read only for a scoped user (the server would 403).
    if (isEdit && isOtherBranchTransfer(user, transfer)) {
      return (
        <EmptyState
          message={OTHER_BRANCH_TEXT}
          action={
            <Button to={`/stock-transfers/${transfer.id}`} variant="secondary">
              عرض التفاصيل
            </Button>
          }
        />
      );
    }
    if (isEdit && !EDITABLE_STATUSES.includes(transfer.status)) {
      return (
        <EmptyState
          message={`لا يمكن تعديل هذا التحويل لأن حالته «${getLabel(DOCUMENT_STATUSES, transfer.status)}»`}
          action={
            <Button to={`/stock-transfers/${transfer.id}`} variant="secondary">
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
        <TransferEditor
          key={id ?? "new"}
          transfer={transfer}
          lists={data.lists}
          initialUnits={data.units}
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

export default StockTransferForm;
