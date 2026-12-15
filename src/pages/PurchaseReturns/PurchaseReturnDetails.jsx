// One purchase return (مرتجع شراء): /purchase-returns/:id — read only, with the actions.
// The buttons follow the state machine (week2flow §6.3): returnActions.js.
// ترحيل takes every STOCK line OUT of the warehouse at the current average cost (the average does not change);
// إلغاء المرتجع puts them back at the same cost, and the quantities can be returned again on the invoice.
// After an action the return the server returned is shown right away (no reload). 409 INVALID_STATUS (someone changed
// it meanwhile) → the Arabic message + a silent refresh, so the buttons follow the real status.
// A DRAFT warns before posting (ترحيل disabled with the reason):
// - a linked return whose invoice is no longer POSTED (cancelled / deleted meanwhile): it can only be deleted;
// - STOCK lines that need more pieces than the warehouse has now (posting would refuse them).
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
import PageLink from "../../components/ui/PageLink";
import StatusBadge from "../../components/ui/StatusBadge";
import useLoadData from "../../hooks/useLoadData";
import useRouteMessage from "../../hooks/useRouteMessage";
import useSessionUser from "../../hooks/useSessionUser";
import { getPurchaseReturnPrint, loadForPrint } from "../../utils/documentPrint";
import { getDefaultCurrency } from "../../utils/documents";
import { getErrorMessage, getLineError, isNotFoundError } from "../../utils/errors";
import { hasPermission } from "../../utils/permissions";
import {
  cancelPurchaseReturn,
  deletePurchaseReturn,
  getCurrencies,
  getProducts,
  getPurchaseInvoice,
  getPurchaseReturn,
  getSupplier,
  getWarehouseStock,
  postPurchaseReturn,
} from "./purchaseReturnsApi";
import { getReturnActions } from "./returnActions";
import { INVOICE_NOT_POSTED } from "./returnForm";
import { getShortLines } from "../../utils/documentStock";
import ReturnInfo from "./components/ReturnInfo";
import ReturnLinesCard from "./components/ReturnLinesCard";

const LIST_LINK = "/purchase-returns";
const INVOICE_NO_LONGER_POSTED = "الفاتورة الأصلية لم تعد مُرحّلة";

// The linked invoice (its currency + status), or { missing: true } when it was deleted.
async function loadInvoice(invoiceId) {
  try {
    return { invoice: await getPurchaseInvoice(invoiceId) };
  } catch (err) {
    if (isNotFoundError(err)) return { invoice: null, missing: true };
    throw err;
  }
}

// The warehouse stock (only a DRAFT needs it: the "not enough stock" alert). A deleted warehouse → null.
async function loadStock(warehouseId) {
  try {
    return await getWarehouseStock(warehouseId);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

// The return (null = not found) + the default currency + the primary unit name of every product ("= 24 قطعة")
// + the linked invoice (currency, status) + the stock of a DRAFT's warehouse + for the print, the supplier (only
// with suppliers.view; any failure → null).
async function loadDetails(id, canSeeParty) {
  let ret;
  try {
    ret = await getPurchaseReturn(id);
  } catch (err) {
    if (isNotFoundError(err)) return { ret: null };
    throw err;
  }
  const [currencies, products, linked, stockRows, party] = await Promise.all([
    getCurrencies(),
    getProducts(),
    ret.purchaseInvoiceId ? loadInvoice(ret.purchaseInvoiceId) : { invoice: null },
    ret.status === "DRAFT" ? loadStock(ret.warehouseId) : null,
    canSeeParty ? loadForPrint(() => getSupplier(ret.supplierId)) : null,
  ]);
  const primaryUnits = new Map(products.map((product) => [product.id, product.primaryItemUnit?.name ?? ""]));
  return {
    ret,
    defaultCurrency: getDefaultCurrency(currencies),
    primaryUnits,
    invoice: linked.invoice,
    invoiceMissing: Boolean(linked.missing),
    stockRows,
    party,
  };
}

function PurchaseReturnDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canSeeParty = hasPermission(useSessionUser(), "suppliers.view");
  const { data, loading, error, refreshError, reload, refresh, setData } = useLoadData(
    () => loadDetails(id, canSeeParty),
    [id, canSeeParty],
  );
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [errorLineIndex, setErrorLineIndex] = useState(null);

  const ret = data?.ret ?? null;
  const ready = !loading && !error && ret;
  const isDraft = ret?.status === "DRAFT";
  // A linked DRAFT whose invoice can't be used any more (cancelled / deleted meanwhile).
  const invoiceBlocked =
    Boolean(ready && isDraft && ret.purchaseInvoiceId) &&
    (data.invoiceMissing || (data.invoice && data.invoice.status !== "POSTED"));
  const shortLines = ready && isDraft && data.stockRows ? getShortLines(ret, data.stockRows) : [];
  const shortText =
    shortLines.length > 0 ? `الكمية المتاحة في المخزن لا تكفي للبنود: ${shortLines.join("، ")} — لا يمكن الترحيل الآن` : "";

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
    // After posting / cancelling the warehouse stock alert no longer applies (only a DRAFT has one).
    setData({ ...data, ret: updated, stockRows: null });
    setActionError("");
    setErrorLineIndex(null);
    showSuccessMessage(message);
  }

  async function handlePost() {
    try {
      showUpdated(await postPurchaseReturn(ret.id), "تم ترحيل المرتجع وإخراج الكميات من المخزن");
    } catch (err) {
      const { code, field } = err.response?.data || {};
      if (code === "BAD_REQUEST" && field === "purchaseInvoiceId") {
        // The invoice was cancelled meanwhile: say it plainly and load the real state (→ the amber alert).
        hideSuccessMessage();
        setActionError(INVOICE_NO_LONGER_POSTED);
        setErrorLineIndex(null);
        refresh();
        return;
      }
      showActionError(err, code === "QUANTITY_EXCEEDED" ? "تم ترحيل مرتجع آخر على نفس البند" : "");
    }
  }

  async function handleCancel() {
    try {
      showUpdated(await cancelPurchaseReturn(ret.id), "تم إلغاء المرتجع وإرجاع الكميات إلى المخزن");
    } catch (err) {
      showActionError(err);
    }
  }

  async function handleDelete() {
    try {
      await deletePurchaseReturn(ret.id);
      navigate(LIST_LINK, { state: { successMessage: `تم حذف مرتجع الشراء ${ret.code}` } });
    } catch (err) {
      showActionError(err);
    }
  }

  // Linked: the invoice's currency (its amounts); not linked: the default currency.
  function currencyOf() {
    if (ret.purchaseInvoiceId) return data.invoice?.currency ?? null;
    return data.defaultCurrency;
  }

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!ret) {
      return (
        <EmptyState
          message="مرتجع الشراء غير موجود أو محذوف"
          action={
            <Button to={LIST_LINK} variant="secondary">
              العودة إلى مرتجعات الشراء
            </Button>
          }
        />
      );
    }
    const currency = currencyOf();
    const isDefaultCurrency = !currency || currency.id === data.defaultCurrency?.id;
    return (
      <>
        {invoiceBlocked && (
          <Alert type="warning" className="mb-4">
            {INVOICE_NOT_POSTED}
          </Alert>
        )}
        {!invoiceBlocked && shortLines.length > 0 && (
          <Alert type="warning" className="mb-4">
            الكمية المتاحة في «{ret.warehouse?.name}» الآن لا تكفي للبنود: {shortLines.join("، ")}. ترحيل المرتجع
            يحتاج رصيدًا كافيًا.{" "}
            <PageLink to={`/purchase-returns/${ret.id}/edit`} className="font-medium underline" fallback={null}>
              تعديل المرتجع
            </PageLink>
          </Alert>
        )}
        <ReturnInfo ret={ret} currency={currency} />
        <ReturnLinesCard ret={ret} primaryUnits={data.primaryUnits} errorLineIndex={errorLineIndex} />
        <TotalsBox
          subTotal={ret.subTotal}
          discountValue={ret.discountValue}
          discountPercent={ret.discountPercent}
          taxValue={ret.taxValue}
          taxPercent={ret.taxPercent}
          taxes={ret.taxes}
          netTotal={ret.netTotal}
          extraRows={[{ key: "refund", label: "المبلغ المسترد", value: ret.refundAmount }]}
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
        مرتجع شراء <span dir="ltr">{ret.code}</span>
      </span>
      <StatusBadge status={ret.status} />
    </span>
  ) : (
    "مرتجع شراء"
  );
  const actions = ready
    ? getReturnActions(ret, invoiceBlocked ? INVOICE_NOT_POSTED : shortText, {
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
          back={{ to: LIST_LINK, label: "مرتجعات الشراء" }}
          action={
            <>
              {ready && (
                <>
                  <DocumentActions key={ret.status} actions={actions} />
                  <DocumentEntriesButton sourceType="PR" document={ret} />
                  <AuditLogButton entityType="PurchaseReturn" record={ret} />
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
      {ready && <PrintDocument {...getPurchaseReturnPrint(ret, { party: data.party, currency: currencyOf() })} />}
    </>
  );
}

export default PurchaseReturnDetails;
