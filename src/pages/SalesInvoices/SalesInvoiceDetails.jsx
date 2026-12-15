// One sales invoice (فاتورة بيع): /sales-invoices/:id — read only, with the actions.
// The buttons follow the state machine (week3flow §6.2): invoiceActions.js.
// ترحيل takes every STOCK line OUT of the warehouse at the current average cost and saves that cost (the lines'
// تكلفة القطعة / تكلفة البند, the card "التكلفة والربح"); إلغاء الفاتورة puts the pieces back at the same cost.
// After an action the invoice the server returned is shown right away (no reload). 409 INVALID_STATUS / 404
// (someone changed it meanwhile) or a post refused for stock → the Arabic message + a silent refresh, so the
// buttons and the stock warning follow the real state.
// A DRAFT warns before posting: STOCK lines that need more pieces than the warehouse has now, or the customer's
// credit limit exceeded (Week 4) — ترحيل disabled. Every status shows the customer's current balance.
// A POSTED invoice with a remaining amount: "تحصيل" → a new receipt voucher for its customer (the amount is NOT
// prefilled: a voucher is not linked to an invoice, decision 9).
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
import PageLink from "../../components/ui/PageLink";
import StatusBadge from "../../components/ui/StatusBadge";
import useLoadData from "../../hooks/useLoadData";
import useRouteMessage from "../../hooks/useRouteMessage";
import { getShortLines } from "../../utils/documentStock";
import { getSalesInvoicePrint } from "../../utils/documentPrint";
import { getDefaultCurrency } from "../../utils/documents";
import { getErrorMessage, getLineError, isNotFoundError } from "../../utils/errors";
import {
  cancelSalesInvoice,
  deleteSalesInvoice,
  getCurrencies,
  getCustomer,
  getProducts,
  getSalesInvoice,
  getWarehouseStock,
  postSalesInvoice,
} from "./salesInvoicesApi";
import { CREDIT_LIMIT_BLOCK_TEXT, getCreditLimitExcess } from "./creditLimit";
import { getInvoiceActions } from "./invoiceActions";
import CreditLimitAlert from "./components/CreditLimitAlert";
import InvoiceCostCard from "./components/InvoiceCostCard";
import InvoiceInfo from "./components/InvoiceInfo";
import InvoiceLinesCard from "./components/InvoiceLinesCard";
import InvoiceReturnsSection from "./components/InvoiceReturnsSection";

const LIST_LINK = "/sales-invoices";

// A record, or null when it was deleted (404): the warehouse stock (only a DRAFT needs it: the "not enough stock"
// alert), the customer (balance + creditLimit; deleted → no warning, balance "-"; also its phone / address / tax
// number on the printed invoice).
async function orNull(load) {
  try {
    return await load();
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

// The invoice (null = not found) + the default currency (its symbol: costs are in it) + the primary unit name of
// every product ("= 60 قطعة") + the stock of a DRAFT's warehouse + the customer.
async function loadDetails(id) {
  let invoice;
  try {
    invoice = await getSalesInvoice(id);
  } catch (err) {
    if (isNotFoundError(err)) return { invoice: null };
    throw err;
  }
  const [currencies, products, stockRows, customer] = await Promise.all([
    getCurrencies(),
    getProducts(),
    invoice.status === "DRAFT" ? orNull(() => getWarehouseStock(invoice.warehouseId)) : null,
    orNull(() => getCustomer(invoice.customerId)),
  ]);
  const primaryUnits = new Map(products.map((product) => [product.id, product.primaryItemUnit?.name ?? ""]));
  return { invoice, defaultCurrency: getDefaultCurrency(currencies), primaryUnits, stockRows, customer };
}

function SalesInvoiceDetails() {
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
  const shortLines = ready && invoice.status === "DRAFT" && data.stockRows ? getShortLines(invoice, data.stockRows) : [];
  const shortText =
    shortLines.length > 0 ? `الكمية المتاحة في المخزن لا تكفي للبنود: ${shortLines.join("، ")} — لا يمكن الترحيل الآن` : "";
  const creditExcess = ready ? getCreditLimitExcess(invoice, data.customer) : null;
  // ONE reason for a disabled ترحيل: the stock first, else the credit limit.
  const postBlockReason = shortText || (creditExcess ? CREDIT_LIMIT_BLOCK_TEXT : "");

  function showActionError(err) {
    hideSuccessMessage();
    setActionError(getErrorMessage(err));
    const lineError = getLineError(err);
    setErrorLineIndex(lineError ? lineError.lineIndex : null);
    // Someone changed / deleted it meanwhile, or the stock / the customer's balance changed: show the real state
    // (status, stock warning, credit limit warning).
    const code = err.response?.data?.code;
    const refreshCodes = ["INVALID_STATUS", "INSUFFICIENT_STOCK", "CREDIT_LIMIT_EXCEEDED"];
    if (refreshCodes.includes(code) || isNotFoundError(err)) refresh();
  }

  function showUpdated(updated, message) {
    // After posting / cancelling the warehouse stock alert no longer applies (only a DRAFT has one).
    setData({ ...data, invoice: updated, stockRows: null });
    setActionError("");
    setErrorLineIndex(null);
    showSuccessMessage(message);
    // Posting / cancelling changed the customer's balance: reload it silently.
    refresh();
  }

  async function handlePost() {
    try {
      showUpdated(await postSalesInvoice(invoice.id), "تم ترحيل الفاتورة وإخراج الكميات من المخزن");
    } catch (err) {
      showActionError(err);
    }
  }

  async function handleCancel() {
    try {
      showUpdated(await cancelSalesInvoice(invoice.id), "تم إلغاء الفاتورة وإرجاع كمياتها إلى المخزن");
    } catch (err) {
      showActionError(err);
    }
  }

  async function handleDelete() {
    try {
      await deleteSalesInvoice(invoice.id);
      // A draft made from a quotation: the server put that quotation back to ACCEPTED (its page loads fresh).
      const quotation = invoice.convertedFromQuotation;
      const successMessage = quotation
        ? `تم حذف فاتورة البيع ${invoice.code} وعاد عرض السعر ${quotation.code} إلى حالة «مقبول»`
        : `تم حذف فاتورة البيع ${invoice.code}`;
      navigate(LIST_LINK, { state: { successMessage } });
    } catch (err) {
      showActionError(err);
    }
  }

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!invoice) {
      return (
        <EmptyState
          message="فاتورة البيع غير موجودة أو محذوفة"
          action={
            <Button to={LIST_LINK} variant="secondary">
              العودة إلى فواتير البيع
            </Button>
          }
        />
      );
    }
    // After posting the invoice keeps paid / remaining AT POSTING (a voucher never changes it; the current debt
    // is the customer's balance in InvoiceInfo).
    const isDraft = invoice.status === "DRAFT";
    const paymentRows = [
      { key: "paid", label: isDraft ? "المدفوع" : "المدفوع مع الفاتورة", value: invoice.paidAmount },
      {
        key: "remaining",
        label: isDraft ? "المتبقي على العميل" : "المتبقي وقت الترحيل",
        value: invoice.remainingAmount,
        strong: true,
      },
    ];
    return (
      <>
        {shortLines.length > 0 && (
          <Alert type="warning" className="mb-4">
            الكمية المتاحة في «{invoice.warehouse?.name}» الآن لا تكفي للبنود: {shortLines.join("، ")}. ترحيل الفاتورة
            يحتاج رصيدًا كافيًا.{" "}
            <PageLink to={`/sales-invoices/${invoice.id}/edit`} className="font-medium underline" fallback={null}>
              تعديل الفاتورة
            </PageLink>
          </Alert>
        )}
        {creditExcess && <CreditLimitAlert invoice={invoice} excess={creditExcess} />}
        <InvoiceInfo
          invoice={invoice}
          customer={data.customer}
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
        <InvoiceCostCard invoice={invoice} defaultSymbol={defaultSymbol} />
        <InvoiceReturnsSection invoice={invoice} />
      </>
    );
  }

  const title = ready ? (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span>
        فاتورة بيع <span dir="ltr">{invoice.code}</span>
      </span>
      <StatusBadge status={invoice.status} />
    </span>
  ) : (
    "فاتورة بيع"
  );
  const actions = ready
    ? getInvoiceActions(invoice, postBlockReason, { onPost: handlePost, onCancel: handleCancel, onDelete: handleDelete })
    : [];

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={title}
          back={{ to: LIST_LINK, label: "فواتير البيع" }}
          action={
            <>
              {ready && (
                <>
                  <DocumentActions key={invoice.status} actions={actions} />
                  <DocumentEntriesButton sourceType="SI" document={invoice} />
                  <AuditLogButton entityType="SalesInvoice" record={invoice} />
                  {invoice.status === "POSTED" && Number(invoice.remainingAmount) > 0 && (
                    <Button
                      variant="secondary"
                      to={`/receipt-vouchers/new?${new URLSearchParams({ customer: invoice.customerId, source: invoice.code })}`}
                      title="سند قبض جديد من عميل الفاتورة"
                    >
                      <HandCoins size={16} />
                      تحصيل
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
          </Alert>
        )}
        {refreshError && (
          <Alert type="error" className="mb-4">
            {refreshError}
          </Alert>
        )}
        {renderContent()}
      </div>
      {ready && <PrintDocument {...getSalesInvoicePrint(invoice, { party: data.customer })} />}
    </>
  );
}

export default SalesInvoiceDetails;
