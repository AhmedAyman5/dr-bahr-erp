// One sales quotation (عرض سعر بيع): /sales-quotations/:id — read only, with the status actions.
// The buttons follow the state machine (week3flow §6.1): quotationActions.js.
// After an action the quotation the server returned is shown right away (no reload). 409 INVALID_STATUS (someone
// changed it meanwhile) → the Arabic message + a silent refresh, so the buttons follow the real status.
// After "تحويل لفاتورة" the new DRAFT invoice opens (/sales-invoices/:id) with a success message, like purchase.
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import ConvertToInvoiceModal from "../../components/documents/ConvertToInvoiceModal";
import AuditLogButton from "../../components/documents/AuditLogButton";
import DocumentActions from "../../components/documents/DocumentActions";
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
import { getSalesQuotationPrint, loadForPrint } from "../../utils/documentPrint";
import { getDefaultCurrency } from "../../utils/documents";
import { getErrorMessage, isNotFoundError } from "../../utils/errors";
import { hasPermission } from "../../utils/permissions";
import {
  changeSalesQuotationStatus,
  convertSalesQuotation,
  deleteSalesQuotation,
  getCurrencies,
  getCustomer,
  getInventories,
  getSalesInvoice,
  getSalesQuotation,
} from "./salesQuotationsApi";
import { getQuotationActions } from "./quotationActions";
import { showsExpired } from "./quotationForm";
import QuotationInfo from "./components/QuotationInfo";
import QuotationLinesCard from "./components/QuotationLinesCard";

const LIST_LINK = "/sales-quotations";
const CONVERT_INTRO =
  "سيتم إنشاء فاتورة بيع «مسودة» بنفس العميل والفرع والبنود والخصم والضريبة، بالعملة الأساسية. البضاعة لا تخرج من المخزن إلا عند ترحيل الفاتورة.";

// The quotation (null = not found) + the invoice it became (CONVERTED only): { code, status }, or
// { deleted: true } when that invoice is gone (404) — an old-data fallback.
// For the print: the default currency (symbol + amount in words) and the customer (only with customers.view; any
// failure → null).
async function loadDetails(id, canSeeParty) {
  let quotation;
  try {
    quotation = await getSalesQuotation(id);
  } catch (err) {
    if (isNotFoundError(err)) return { quotation: null, invoice: null };
    throw err;
  }
  let invoice = null;
  if (quotation.convertedToInvoiceId) {
    try {
      invoice = await getSalesInvoice(quotation.convertedToInvoiceId);
    } catch (err) {
      if (!isNotFoundError(err)) throw err;
      invoice = { deleted: true };
    }
  }
  const [currencies, party] = await Promise.all([
    loadForPrint(getCurrencies),
    canSeeParty ? loadForPrint(() => getCustomer(quotation.customerId)) : null,
  ]);
  return { quotation, invoice, party, currency: currencies ? getDefaultCurrency(currencies) : null };
}

function SalesQuotationDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canSeeParty = hasPermission(useSessionUser(), "customers.view");
  const { data, loading, error, refreshError, reload, refresh, setData } = useLoadData(
    () => loadDetails(id, canSeeParty),
    [id, canSeeParty],
  );
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [convertOpen, setConvertOpen] = useState(false);

  const quotation = data?.quotation ?? null;
  const invoice = data?.invoice ?? null;
  const ready = !loading && !error && quotation;

  function showActionError(err) {
    hideSuccessMessage();
    setActionError(getErrorMessage(err));
    // Someone changed / deleted it meanwhile: show the real state.
    if (err.response?.data?.code === "INVALID_STATUS" || isNotFoundError(err)) refresh();
  }

  async function changeStatus(status, message) {
    try {
      const updated = await changeSalesQuotationStatus(quotation.id, status);
      setData({ ...data, quotation: updated });
      setActionError("");
      showSuccessMessage(message);
    } catch (err) {
      showActionError(err);
    }
  }

  async function handleDelete() {
    try {
      await deleteSalesQuotation(quotation.id);
      navigate(LIST_LINK, { state: { successMessage: `تم حذف عرض السعر ${quotation.code}` } });
    } catch (err) {
      showActionError(err);
    }
  }

  function openConvert() {
    setActionError("");
    setConvertOpen(true);
  }

  function handleConverted(result) {
    setConvertOpen(false);
    navigate(`/sales-invoices/${result.invoice.id}`, {
      state: {
        successMessage: `تم إنشاء فاتورة البيع ${result.invoice.code} من عرض السعر ${result.quotation.code} — راجعها ثم رحّلها`,
      },
    });
  }

  function handleConvertConflict(message) {
    setConvertOpen(false);
    hideSuccessMessage();
    setActionError(message);
    refresh();
  }

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!quotation) {
      return (
        <EmptyState
          message="عرض السعر غير موجود أو محذوف"
          action={
            <Button to={LIST_LINK} variant="secondary">
              العودة إلى عروض الأسعار
            </Button>
          }
        />
      );
    }
    return (
      <>
        <QuotationInfo quotation={quotation} invoice={invoice} />
        <QuotationLinesCard lines={quotation.lines} />
        <TotalsBox
          subTotal={quotation.subTotal}
          discountValue={quotation.discountValue}
          discountPercent={quotation.discountPercent}
          taxValue={quotation.taxValue}
          taxPercent={quotation.taxPercent}
          taxes={quotation.taxes}
          netTotal={quotation.netTotal}
        />
      </>
    );
  }

  const title = ready ? (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span>
        عرض سعر بيع <span dir="ltr">{quotation.code}</span>
      </span>
      <StatusBadge status={quotation.status} />
      {showsExpired(quotation) && <StatusBadge expired />}
    </span>
  ) : (
    "عرض سعر بيع"
  );
  const actions = ready
    ? getQuotationActions(quotation, { onChangeStatus: changeStatus, onDelete: handleDelete, onConvert: openConvert })
    : [];

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={title}
          back={{ to: LIST_LINK, label: "عروض أسعار البيع" }}
          action={
            <>
              {ready && (
                <>
                  <DocumentActions key={quotation.status} actions={actions} />
                  <AuditLogButton entityType="SalesQuotation" record={quotation} />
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

        {convertOpen && ready && (
          <ConvertToInvoiceModal
            quotation={quotation}
            title="تحويل العرض إلى فاتورة بيع"
            intro={CONVERT_INTRO}
            convert={(form, needsWarehouse) => convertSalesQuotation(quotation.id, form, needsWarehouse)}
            loadInventories={getInventories}
            onClose={() => setConvertOpen(false)}
            onConverted={handleConverted}
            onStatusConflict={handleConvertConflict}
          />
        )}
      </div>
      {ready && <PrintDocument {...getSalesQuotationPrint(quotation, data)} />}
    </>
  );
}

export default SalesQuotationDetails;
