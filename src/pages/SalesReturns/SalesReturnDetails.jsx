// One sales return (مرتجع بيع): /sales-returns/:id — read only, with the actions.
// The buttons follow the state machine (week3flow §6.3): returnActions.js.
// ترحيل puts every STOCK line back INTO the invoice's warehouse at the invoice line's stockUnitCost (the cost it left
// with); إلغاء المرتجع takes the pieces out again at the current average, and the quantities can be returned again.
// After an action the return the server returned is shown right away (no reload). 409 INVALID_STATUS / 404 (someone
// changed it meanwhile) → the Arabic message + a silent refresh, so the buttons follow the real status.
// A DRAFT whose invoice is no longer POSTED (cancelled / deleted meanwhile): amber alert + ترحيل disabled (it can only
// be deleted). No stock check: the goods come IN.
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import AuditLogButton from "../../components/documents/AuditLogButton";
import DocumentActions from "../../components/documents/DocumentActions";
import DocumentEntriesButton from "../../components/documents/DocumentEntriesButton";
import TotalsBox from "../../components/documents/TotalsBox";
import PrintButton from "../../components/print/PrintButton";
import PrintDocument from "../../components/print/PrintDocument";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import StatusBadge from "../../components/ui/StatusBadge";
import useLoadData from "../../hooks/useLoadData";
import useRouteMessage from "../../hooks/useRouteMessage";
import useSessionUser from "../../hooks/useSessionUser";
import { getSalesReturnPrint, loadForPrint } from "../../utils/documentPrint";
import { getDefaultCurrency } from "../../utils/documents";
import { getErrorMessage, getLineError, isNotFoundError } from "../../utils/errors";
import { hasPermission } from "../../utils/permissions";
import {
  cancelSalesReturn,
  deleteSalesReturn,
  getCurrencies,
  getCustomer,
  getProducts,
  getSalesInvoice,
  getSalesReturn,
  postSalesReturn,
} from "./salesReturnsApi";
import { getReturnActions } from "./returnActions";
import { INVOICE_NOT_POSTED } from "./returnForm";
import ReturnInfo from "./components/ReturnInfo";
import ReturnLinesCard from "./components/ReturnLinesCard";

const LIST_LINK = "/sales-returns";
const INVOICE_NO_LONGER_POSTED = "فاتورة البيع الأصلية لم تعد مُرحّلة";
const SOLD_AGAIN = "تم بيع جزء من البضاعة الراجعة، لذلك لا يمكن إلغاء المرتجع";
// Week 8 (week8flow §7.2): a DAMAGED return whose goods left the damaged-goods warehouse (a scrap note / a transfer).
const DAMAGED_MOVED = "جزء من البضاعة التالفة خرج من مخزن التالف (إذن هالك أو تحويل): ألغِه الأول وبعدين ألغِ المرتجع";

// The invoice (its currency + status), or { missing: true } when it was deleted.
async function loadInvoice(invoiceId) {
  try {
    return { invoice: await getSalesInvoice(invoiceId) };
  } catch (err) {
    if (isNotFoundError(err)) return { invoice: null, missing: true };
    throw err;
  }
}

// The return (null = not found) + the invoice (currency, status) + the default currency (its symbol: costs are in
// it) + the primary unit name of every product ("= 12 قطعة") + for the print, the customer (only with
// customers.view; any failure → null).
async function loadDetails(id, canSeeParty) {
  let ret;
  try {
    ret = await getSalesReturn(id);
  } catch (err) {
    if (isNotFoundError(err)) return { ret: null };
    throw err;
  }
  const [currencies, products, linked, party] = await Promise.all([
    getCurrencies(),
    getProducts(),
    loadInvoice(ret.salesInvoiceId),
    canSeeParty ? loadForPrint(() => getCustomer(ret.customerId)) : null,
  ]);
  const primaryUnits = new Map(products.map((product) => [product.id, product.primaryItemUnit?.name ?? ""]));
  return {
    ret,
    defaultCurrency: getDefaultCurrency(currencies),
    primaryUnits,
    invoice: linked.invoice,
    invoiceMissing: Boolean(linked.missing),
    party,
  };
}

function SalesReturnDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canSeeParty = hasPermission(useSessionUser(), "customers.view");
  const { data, loading, error, refreshError, reload, refresh, setData } = useLoadData(
    () => loadDetails(id, canSeeParty),
    [id, canSeeParty],
  );
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [errorLineIndex, setErrorLineIndex] = useState(null);

  const ret = data?.ret ?? null;
  const ready = !loading && !error && ret;
  // A DRAFT whose invoice can't be used any more (cancelled / deleted meanwhile).
  const invoiceBlocked =
    Boolean(ready && ret.status === "DRAFT") &&
    (data.invoiceMissing || (data.invoice && data.invoice.status !== "POSTED"));

  function showActionError(err, extra = "") {
    hideSuccessMessage();
    const message = getErrorMessage(err);
    setActionError(extra ? `${message} — ${extra}` : message);
    const lineError = getLineError(err);
    setErrorLineIndex(lineError ? lineError.lineIndex : null);
    // Someone changed / deleted it meanwhile: show the real state.
    if (err.response?.data?.code === "INVALID_STATUS" || isNotFoundError(err)) refresh();
  }

  function showUpdated(updated, message) {
    setData({ ...data, ret: updated });
    setActionError("");
    setErrorLineIndex(null);
    showSuccessMessage(message);
  }

  async function handlePost() {
    try {
      showUpdated(await postSalesReturn(ret.id), "تم ترحيل المرتجع وإرجاع الكميات إلى المخزن");
    } catch (err) {
      const { code, field } = err.response?.data || {};
      if (code === "BAD_REQUEST" && field === "salesInvoiceId") {
        // The invoice was cancelled meanwhile: say it plainly and load the real state (→ the amber alert).
        hideSuccessMessage();
        setActionError(INVOICE_NO_LONGER_POSTED);
        setErrorLineIndex(null);
        refresh();
        return;
      }
      showActionError(err, code === "QUANTITY_EXCEEDED" ? "تم ترحيل مرتجع آخر على نفس البند" : "");
      // What is left to return changed: load the real state.
      if (code === "QUANTITY_EXCEEDED") refresh();
    }
  }

  async function handleCancel() {
    try {
      showUpdated(await cancelSalesReturn(ret.id), "تم إلغاء المرتجع وإخراج كمياته من المخزن");
    } catch (err) {
      const stockText = ret.condition === "DAMAGED" ? DAMAGED_MOVED : SOLD_AGAIN;
      showActionError(err, err.response?.data?.code === "INSUFFICIENT_STOCK" ? stockText : "");
    }
  }

  async function handleDelete() {
    try {
      await deleteSalesReturn(ret.id);
      navigate(LIST_LINK, { state: { successMessage: `تم حذف مرتجع البيع ${ret.code}` } });
    } catch (err) {
      showActionError(err);
    }
  }

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!ret) {
      return (
        <EmptyState
          message="مرتجع البيع غير موجود أو محذوف"
          action={
            <Button to={LIST_LINK} variant="secondary">
              العودة إلى مرتجعات البيع
            </Button>
          }
        />
      );
    }
    const currency = data.invoice?.currency ?? null;
    const isDefaultCurrency = !currency || currency.id === data.defaultCurrency?.id;
    const defaultSymbol = data.defaultCurrency?.symbol || data.defaultCurrency?.code || "";
    return (
      <>
        {invoiceBlocked && (
          <Alert type="warning" className="mb-4">
            {INVOICE_NOT_POSTED}
          </Alert>
        )}
        <ReturnInfo ret={ret} currency={currency} defaultSymbol={defaultSymbol} />
        <ReturnLinesCard
          ret={ret}
          primaryUnits={data.primaryUnits}
          defaultSymbol={defaultSymbol}
          errorLineIndex={errorLineIndex}
        />
        <TotalsBox
          subTotal={ret.subTotal}
          discountValue={ret.discountValue}
          discountPercent={ret.discountPercent}
          taxValue={ret.taxValue}
          taxPercent={ret.taxPercent}
          taxes={ret.taxes}
          netTotal={ret.netTotal}
          extraRows={[{ key: "refund", label: "المبلغ المردود للعميل", value: ret.refundAmount }]}
          currencyCaption={
            isDefaultCurrency ? undefined : `المبالغ بعملة الفاتورة: ${currency.name} (${currency.code})`
          }
        />
      </>
    );
  }

  const title = ready ? (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span>
        مرتجع بيع <span dir="ltr">{ret.code}</span>
      </span>
      <StatusBadge status={ret.status} />
    </span>
  ) : (
    "مرتجع بيع"
  );
  const actions = ready
    ? getReturnActions(ret, invoiceBlocked ? INVOICE_NOT_POSTED : "", {
        onPost: handlePost,
        onCancel: handleCancel,
        onDelete: handleDelete,
      })
    : [];

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={title}
          back={{ to: LIST_LINK, label: "مرتجعات البيع" }}
          action={
            <>
              {ready && (
                <>
                  <DocumentActions key={ret.status} actions={actions} />
                  <DocumentEntriesButton sourceType="SR" document={ret} />
                  <AuditLogButton entityType="SalesReturn" record={ret} />
                </>
              )}
              <PrintButton disabled={!ready} />
            </>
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
      </div>
      {ready && (
        <PrintDocument
          {...getSalesReturnPrint(ret, { party: data.party, currency: data.invoice?.currency ?? data.defaultCurrency })}
        />
      )}
    </>
  );
}

export default SalesReturnDetails;
