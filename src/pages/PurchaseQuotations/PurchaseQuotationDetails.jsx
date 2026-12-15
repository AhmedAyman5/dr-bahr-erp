// One purchase quotation (عرض سعر شراء): /purchase-quotations/:id — read only, with the status actions.
// The buttons follow the state machine (week2flow §6.1): quotationActions.js.
// After an action the quotation the server returned is shown right away (no reload). 409 INVALID_STATUS (someone
// changed it meanwhile) → the Arabic message + a silent refresh, so the buttons follow the real status.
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
import { getPurchaseQuotationPrint, loadForPrint } from "../../utils/documentPrint";
import { getDefaultCurrency } from "../../utils/documents";
import { getErrorMessage, isNotFoundError } from "../../utils/errors";
import { hasPermission } from "../../utils/permissions";
import {
  changePurchaseQuotationStatus,
  convertPurchaseQuotation,
  deletePurchaseQuotation,
  getCurrencies,
  getInventories,
  getPurchaseInvoice,
  getPurchaseQuotation,
  getSupplier,
} from "./purchaseQuotationsApi";
import { getQuotationActions } from "./quotationActions";
import { showsExpired } from "./quotationForm";
import QuotationInfo from "./components/QuotationInfo";
import QuotationLinesCard from "./components/QuotationLinesCard";

const LIST_LINK = "/purchase-quotations";
const CONVERT_INTRO =
  "سيتم إنشاء فاتورة شراء «مسودة» بنفس المورد والفرع والبنود والخصم والضريبة، بالعملة الأساسية. المخزون لا يتغير إلا عند ترحيل الفاتورة.";

// The quotation (null = not found) + the invoice it became (CONVERTED only): { code, status }, or
// { deleted: true } when that invoice is gone (404) — only old data from before backend fix 402c4b2.
// For the print: the default currency (symbol + amount in words) and the supplier (only with suppliers.view; any
// failure → null).
async function loadDetails(id, canSeeParty) {
  let quotation;
  try {
    quotation = await getPurchaseQuotation(id);
  } catch (err) {
    if (isNotFoundError(err)) return { quotation: null, invoice: null };
    throw err;
  }
  let invoice = null;
  if (quotation.convertedToInvoiceId) {
    try {
      invoice = await getPurchaseInvoice(quotation.convertedToInvoiceId);
    } catch (err) {
      if (!isNotFoundError(err)) throw err;
      invoice = { deleted: true };
    }
  }
  const [currencies, party] = await Promise.all([
    loadForPrint(getCurrencies),
    canSeeParty ? loadForPrint(() => getSupplier(quotation.supplierId)) : null,
  ]);
  return { quotation, invoice, party, currency: currencies ? getDefaultCurrency(currencies) : null };
}

function PurchaseQuotationDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canSeeParty = hasPermission(useSessionUser(), "suppliers.view");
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
      const updated = await changePurchaseQuotationStatus(quotation.id, status);
      setData({ ...data, quotation: updated });
      setActionError("");
      showSuccessMessage(message);
    } catch (err) {
      showActionError(err);
    }
  }

  async function handleDelete() {
    try {
      await deletePurchaseQuotation(quotation.id);
      navigate(LIST_LINK, { state: { successMessage: `تم حذف عرض السعر ${quotation.code}` } });
    } catch (err) {
      showActionError(err);
    }
  }

  function openConvert() {
    setActionError("");
    setConvertOpen(true);
  }

  // The new DRAFT invoice opens right away: it is reviewed (e.g. expiry dates) and posted there.
  function handleConverted(result) {
    setConvertOpen(false);
    navigate(`/purchase-invoices/${result.invoice.id}`, {
      state: {
        successMessage: `تم إنشاء الفاتورة ${result.invoice.code} من عرض السعر ${result.quotation.code} — راجعها ثم رحّلها`,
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
        عرض سعر شراء <span dir="ltr">{quotation.code}</span>
      </span>
      <StatusBadge status={quotation.status} />
      {showsExpired(quotation) && <StatusBadge expired />}
    </span>
  ) : (
    "عرض سعر شراء"
  );
  const actions = ready
    ? getQuotationActions(quotation, { onChangeStatus: changeStatus, onDelete: handleDelete, onConvert: openConvert })
    : [];

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={title}
          back={{ to: LIST_LINK, label: "عروض أسعار الشراء" }}
          action={
            <>
              {ready && (
                <>
                  <DocumentActions key={quotation.status} actions={actions} />
                  <AuditLogButton entityType="PurchaseQuotation" record={quotation} />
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
            title="تحويل العرض إلى فاتورة شراء"
            intro={CONVERT_INTRO}
            convert={(form, needsWarehouse) => convertPurchaseQuotation(quotation.id, form, needsWarehouse)}
            loadInventories={getInventories}
            onClose={() => setConvertOpen(false)}
            onConverted={handleConverted}
            onStatusConflict={handleConvertConflict}
          />
        )}
      </div>
      {ready && <PrintDocument {...getPurchaseQuotationPrint(quotation, data)} />}
    </>
  );
}

export default PurchaseQuotationDetails;
