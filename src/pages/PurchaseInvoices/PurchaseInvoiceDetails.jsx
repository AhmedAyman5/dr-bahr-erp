// One purchase invoice (فاتورة شراء): /purchase-invoices/:id — read only, with the actions.
// The buttons follow the state machine (week2flow §6.2): invoiceActions.js.
// ترحيل adds every STOCK line to the warehouse (stock cost = the line after discounts, in the default currency);
// إلغاء takes those quantities out again (refused when part of them was already used).
// After an action the invoice the server returned is shown right away (no reload). 409 INVALID_STATUS (someone
// changed it meanwhile) → the Arabic message + a silent refresh, so the buttons follow the real status.
// A DRAFT warns before posting: lines without a required expiry date (ترحيل disabled), a duplicate supplier bill.
// Week 4: posting is refused while another POSTED invoice of the supplier has the same bill number (the error +
// a silent refresh: the duplicate warning names it). Every status shows the supplier's current balance.
// A POSTED invoice with a remaining amount: "سداد" → a new payment voucher for its supplier (no amount prefilled).
// Week 10: «مصاريف الشراء» (InvoiceCostsSection); a cancel refused by a POSTED purchase cost → its text + a link there.
// Prompt 101 (0.7): the landed cost columns (InvoiceLinesCard) + the «مصاريف الشراء» total under the totals
// (InvoiceLandedCost, never in the total) + the print. The 3 fields are computed when the invoice is READ: posting /
// cancelling a purchase cost happens on its own page, and coming back here loads the invoice again (useLoadData).
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { HandCoins } from "lucide-react";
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
import { getPurchaseInvoicePrint } from "../../utils/documentPrint";
import { getDefaultCurrency } from "../../utils/documents";
import { getErrorMessage, getLineError, isNotFoundError } from "../../utils/errors";
import { PURCHASE_COSTS_BLOCK_CANCEL_AR } from "../../utils/errorTexts";
import {
  cancelPurchaseInvoice,
  deletePurchaseInvoice,
  getCurrencies,
  getProducts,
  getPurchaseInvoice,
  getSupplier,
  postPurchaseInvoice,
  searchSupplierInvoices,
} from "./purchaseInvoicesApi";
import { getInvoiceActions } from "./invoiceActions";
import { findDuplicateInvoice, getMissingExpiryLines } from "./invoiceForm";
import InvoiceDraftWarnings from "./components/InvoiceDraftWarnings";
import InvoiceInfo from "./components/InvoiceInfo";
import InvoiceLandedCost from "./components/InvoiceLandedCost";
import InvoiceLinesCard from "./components/InvoiceLinesCard";
import InvoiceCostsSection, { CostsSectionLink } from "./components/InvoiceCostsSection";
import InvoiceReturnsSection from "./components/InvoiceReturnsSection";

const LIST_LINK = "/purchase-invoices";

// A DRAFT with a supplier bill number: another invoice of the same supplier with the same number, or null.
// A failed check shows nothing (a warning only).
async function loadDuplicate(invoice) {
  if (invoice.status !== "DRAFT" || !invoice.supplierInvoiceNumber) return null;
  try {
    const invoices = await searchSupplierInvoices(invoice.supplierId, invoice.supplierInvoiceNumber);
    return findDuplicateInvoice(invoices, invoice.supplierInvoiceNumber, invoice.id);
  } catch {
    return null;
  }
}

// The supplier (its current balance; its phone / tax number on the print). Deleted → null (balance "-").
async function loadSupplier(supplierId) {
  try {
    return await getSupplier(supplierId);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

// The invoice (null = not found) + the default currency (its symbol: stock costs are in it) + the primary unit
// name of every product ("= 120 قطعة") + the duplicate bill warning of a draft + the supplier.
async function loadDetails(id) {
  let invoice;
  try {
    invoice = await getPurchaseInvoice(id);
  } catch (err) {
    if (isNotFoundError(err)) return { invoice: null };
    throw err;
  }
  const [currencies, products, duplicate, supplier] = await Promise.all([
    getCurrencies(),
    getProducts(),
    loadDuplicate(invoice),
    loadSupplier(invoice.supplierId),
  ]);
  const primaryUnits = new Map(products.map((product) => [product.id, product.primaryItemUnit?.name ?? ""]));
  return { invoice, defaultCurrency: getDefaultCurrency(currencies), primaryUnits, duplicate, supplier };
}

function PurchaseInvoiceDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, loading, error, refreshError, reload, refresh, setData } = useLoadData(() => loadDetails(id), [id]);
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [errorLineIndex, setErrorLineIndex] = useState(null);

  const invoice = data?.invoice ?? null;
  const ready = !loading && !error && invoice;
  const defaultSymbol = data?.defaultCurrency?.symbol || data?.defaultCurrency?.code || "";
  const isDefaultCurrency = invoice?.currencyId === data?.defaultCurrency?.id;

  function showActionError(err, extra = "") {
    hideSuccessMessage();
    const message = getErrorMessage(err);
    setActionError(extra ? `${message} — ${extra}` : message);
    const lineError = getLineError(err);
    setErrorLineIndex(lineError ? lineError.lineIndex : null);
    // Someone changed / deleted it meanwhile, or another invoice of the supplier was posted with the same bill
    // number (the duplicate warning shows it): show the real state.
    const { code, field } = err.response?.data || {};
    const duplicateBill = code === "BAD_REQUEST" && field === "supplierInvoiceNumber";
    if (code === "INVALID_STATUS" || duplicateBill || isNotFoundError(err)) refresh();
  }

  function showUpdated(updated, message) {
    setData({ ...data, invoice: updated, duplicate: null });
    setActionError("");
    setErrorLineIndex(null);
    showSuccessMessage(message);
    // Posting / cancelling changed the supplier's balance: reload it silently.
    refresh();
  }

  async function handlePost() {
    try {
      showUpdated(await postPurchaseInvoice(invoice.id), "تم ترحيل الفاتورة وإضافة الكميات إلى المخزن");
    } catch (err) {
      const { code, field } = err.response?.data || {};
      const missingExpiry = code === "VALIDATION_FAILED" && /^lines\.\d+\.expiryDate$/.test(field ?? "");
      showActionError(err, missingExpiry ? "عدّل الفاتورة لإضافته" : "");
    }
  }

  async function handleCancel() {
    try {
      showUpdated(await cancelPurchaseInvoice(invoice.id), "تم إلغاء الفاتورة وسحب كمياتها من المخزن");
    } catch (err) {
      const used = err.response?.data?.code === "INSUFFICIENT_STOCK";
      showActionError(err, used ? "تم صرف جزء من بضاعة هذه الفاتورة، لذلك لا يمكن إلغاؤها" : "");
    }
  }

  async function handleDelete() {
    try {
      await deletePurchaseInvoice(invoice.id);
      // A draft made from a quotation: the server put that quotation back to ACCEPTED (its page loads fresh).
      const quotation = invoice.convertedFromQuotation;
      const successMessage = quotation
        ? `تم حذف فاتورة الشراء ${invoice.code} وعاد عرض السعر ${quotation.code} إلى حالة «مقبول»`
        : `تم حذف فاتورة الشراء ${invoice.code}`;
      navigate(LIST_LINK, { state: { successMessage } });
    } catch (err) {
      showActionError(err);
    }
  }

  function renderContent(missingExpiry) {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!invoice) {
      return (
        <EmptyState
          message="فاتورة الشراء غير موجودة أو محذوفة"
          action={
            <Button to={LIST_LINK} variant="secondary">
              العودة إلى فواتير الشراء
            </Button>
          }
        />
      );
    }
    // After posting the invoice keeps paid / remaining AT POSTING (a voucher never changes it; the current debt
    // is the supplier's balance in InvoiceInfo).
    const isDraft = invoice.status === "DRAFT";
    const paymentRows = [
      { key: "paid", label: isDraft ? "المدفوع" : "المدفوع مع الفاتورة", value: invoice.paidAmount },
      {
        key: "remaining",
        label: isDraft ? "المتبقي" : "المتبقي وقت الترحيل",
        value: invoice.remainingAmount,
        strong: true,
      },
    ];
    return (
      <>
        <InvoiceDraftWarnings invoice={invoice} missingExpiry={missingExpiry} duplicate={data.duplicate} />
        <InvoiceInfo
          invoice={invoice}
          supplier={data.supplier}
          isDefaultCurrency={isDefaultCurrency}
          defaultSymbol={defaultSymbol}
        />
        <InvoiceLinesCard
          invoice={invoice}
          primaryUnits={data.primaryUnits}
          defaultSymbol={defaultSymbol}
          errorLineIndex={errorLineIndex}
        />
        <TotalsBox
          subTotal={invoice.subTotal}
          discountValue={invoice.discountValue}
          discountPercent={invoice.discountPercent}
          taxValue={invoice.taxValue}
          taxPercent={invoice.taxPercent}
          taxes={invoice.taxes}
          netTotal={invoice.netTotal}
          extraRows={paymentRows}
          currencyCaption={
            isDefaultCurrency || !invoice.currency
              ? undefined
              : `المبالغ بعملة: ${invoice.currency.name} (${invoice.currency.code})`
          }
        />
        <InvoiceLandedCost invoice={invoice} defaultSymbol={defaultSymbol} />
        <InvoiceReturnsSection invoice={invoice} />
        <InvoiceCostsSection invoice={invoice} />
      </>
    );
  }

  const missingExpiry = ready && invoice.status === "DRAFT" ? getMissingExpiryLines(invoice) : [];
  const missingExpiryText =
    missingExpiry.length > 0 ? `أدخل تاريخ الصلاحية للبنود: ${missingExpiry.join("، ")} قبل الترحيل` : "";

  const title = ready ? (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span>
        فاتورة شراء <span dir="ltr">{invoice.code}</span>
      </span>
      <StatusBadge status={invoice.status} />
    </span>
  ) : (
    "فاتورة شراء"
  );
  const actions = ready
    ? getInvoiceActions(invoice, missingExpiryText, { onPost: handlePost, onCancel: handleCancel, onDelete: handleDelete })
    : [];

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={title}
          back={{ to: LIST_LINK, label: "فواتير الشراء" }}
          action={
            <>
              {ready && (
                <>
                  <DocumentActions key={invoice.status} actions={actions} />
                  <DocumentEntriesButton sourceType="PI" document={invoice} />
                  <AuditLogButton entityType="PurchaseInvoice" record={invoice} />
                  {invoice.status === "POSTED" && Number(invoice.remainingAmount) > 0 && (
                    <Button
                      variant="secondary"
                      to={`/payment-vouchers/new?${new URLSearchParams({ supplier: invoice.supplierId, source: invoice.code })}`}
                      title="سند صرف جديد لمورد الفاتورة"
                    >
                      <HandCoins size={16} />
                      سداد
                    </Button>
                  )}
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
            {actionError === PURCHASE_COSTS_BLOCK_CANCEL_AR && <CostsSectionLink />}
          </Alert>
        )}
        {refreshError && (
          <Alert type="error" className="mb-4">
            {refreshError}
          </Alert>
        )}
        {renderContent(missingExpiry)}
      </div>
      {ready && <PrintDocument {...getPurchaseInvoicePrint(invoice, { party: data.supplier, defaultCurrency: data.defaultCurrency })} />}
    </>
  );
}

export default PurchaseInvoiceDetails;
