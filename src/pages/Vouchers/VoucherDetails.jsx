// One receipt / payment voucher: /<basePath>/:id (type from the route) — read only, with the actions.
// The buttons follow the state machine (week4flow §6.3): voucherActions.js. ترحيل writes the journal entry (RV: the
// cash box debit / the party credit; PV: the other way round); إلغاء reverses it with the same date.
// Loads the voucher + (a customer / supplier party) its CURRENT balance (GET /customer/:id or /supplier/:id).
// After an action the voucher the server returned is shown right away (no reload), then a silent refresh brings the
// party's new balance. 409 INVALID_STATUS / 404, or a post refused (a party / account / cash box deleted since the
// save) → the Arabic message + a silent refresh, so the buttons follow the real state.
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import AuditLogButton from "../../components/documents/AuditLogButton";
import DocumentActions from "../../components/documents/DocumentActions";
import DocumentEntriesButton from "../../components/documents/DocumentEntriesButton";
import PrintButton from "../../components/print/PrintButton";
import PrintVoucher from "../../components/print/PrintVoucher";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import StatusBadge from "../../components/ui/StatusBadge";
import useLoadData from "../../hooks/useLoadData";
import useRouteMessage from "../../hooks/useRouteMessage";
import { getVoucherPrint, loadForPrint } from "../../utils/documentPrint";
import { getDefaultCurrency } from "../../utils/documents";
import { isNotFoundError } from "../../utils/errors";
import { getVoucherActions } from "./voucherActions";
import { getVoucherErrorMessage } from "./voucherFormHelpers";
import { getVoucherType } from "./voucherTypes";
import {
  cancelVoucher,
  deleteVoucher,
  getCurrencies,
  getCustomer,
  getSupplier,
  getVoucher,
  postVoucher,
} from "./vouchersApi";
import VoucherInfo from "./components/VoucherInfo";

// A record, or null when it does not exist / was deleted (a 404 is not a page error).
async function orNull(load) {
  try {
    return await load();
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

// The voucher (null = not found) + its customer / supplier with the current balance (null for an ACCOUNT party)
// + the default currency for the print (symbol + amount in words; a failure → null).
async function loadDetails(config, id) {
  const voucher = await orNull(() => getVoucher(config, id));
  if (!voucher) return { voucher: null, party: null };
  let loadParty = null;
  if (voucher.partyType === "CUSTOMER" && voucher.customerId) loadParty = () => getCustomer(voucher.customerId);
  if (voucher.partyType === "SUPPLIER" && voucher.supplierId) loadParty = () => getSupplier(voucher.supplierId);
  const [party, currencies] = await Promise.all([loadParty ? orNull(loadParty) : null, loadForPrint(getCurrencies)]);
  return { voucher, party, defaultCurrency: currencies ? getDefaultCurrency(currencies) : null };
}

function VoucherDetails({ type }) {
  const config = getVoucherType(type);
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, loading, error, refreshError, reload, refresh, setData } = useLoadData(() => loadDetails(config, id), [id]);
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");

  const voucher = data?.voucher ?? null;
  const ready = !loading && !error && voucher;
  const listLink = config.basePath;

  function showActionError(err) {
    hideSuccessMessage();
    setActionError(getVoucherErrorMessage(err, voucher?.accountId));
    // Changed / deleted meanwhile, or a choice deleted since the save: show the real state.
    refresh();
  }

  // The voucher the server returned at once; the party's balance follows with the silent refresh.
  function showUpdated(updated, message) {
    setData({ ...data, voucher: updated });
    setActionError("");
    showSuccessMessage(message);
    refresh();
  }

  async function handlePost() {
    try {
      showUpdated(await postVoucher(config, voucher.id), `تم ترحيل ${config.singular} ${voucher.code}`);
    } catch (err) {
      showActionError(err);
    }
  }

  async function handleCancel() {
    try {
      showUpdated(await cancelVoucher(config, voucher.id), `تم إلغاء ${config.singular} ${voucher.code} وعكس قيده`);
    } catch (err) {
      showActionError(err);
    }
  }

  async function handleDelete() {
    try {
      await deleteVoucher(config, voucher.id);
      navigate(listLink, { state: { successMessage: `تم حذف ${config.singular} ${voucher.code}` } });
    } catch (err) {
      showActionError(err);
    }
  }

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!voucher) {
      return (
        <EmptyState
          message={`${config.singular} غير موجود أو محذوف`}
          action={
            <Button to={listLink} variant="secondary">
              العودة إلى {config.title}
            </Button>
          }
        />
      );
    }
    return <VoucherInfo voucher={voucher} party={data.party} />;
  }

  const title = ready ? (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span>
        {config.singular} <span dir="ltr">{voucher.code}</span>
      </span>
      <StatusBadge status={voucher.status} />
    </span>
  ) : (
    config.singular
  );
  const actions = ready
    ? getVoucherActions(config, voucher, { onPost: handlePost, onCancel: handleCancel, onDelete: handleDelete })
    : [];

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={title}
          back={{ to: listLink, label: config.title }}
          action={
            <>
              {ready && (
                <>
                  <DocumentActions key={voucher.status} actions={actions} />
                  <DocumentEntriesButton sourceType={config.sourceType} document={voucher} />
                  <AuditLogButton entityType="Voucher" record={voucher} />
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
      {ready && <PrintVoucher {...getVoucherPrint(voucher, type, data.defaultCurrency)} />}
    </>
  );
}

export default VoucherDetails;
