// One payroll: /payrolls/:id (payroll.view) — the header (PayrollInfo), the lines (PayrollLinesTable), the actions
// (payrollActions.js) and the payslips print (PayslipPrint, one A4 page per employee). Every number is the server's.
//   DRAFT     an amber note: the draft never changes by itself → «احسب تاني» (shows the new numbers) · تعديل
//             (PayrollFormModal: pay date / cash box / notes) · «صرف الرواتب» (asks first, with the numbers on screen)
//             · مسح. A post refused because the data changed shows «احسب تاني» RIGHT THERE: it is never chained to
//             the post by code (week11flow decision 8). A net below 0 → the row red + an alert (the post is refused).
//   POSTED    read only; «إلغاء المسير» (the entry reversed, the installments back, the month open again).
//   CANCELLED read only (the print says «ملغي»).
// After an action the payroll the server returned is shown at once; a refused one → its Arabic text + a silent refresh.
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import AuditLogButton from "../../components/documents/AuditLogButton";
import DocumentActions from "../../components/documents/DocumentActions";
import DocumentEntriesButton from "../../components/documents/DocumentEntriesButton";
import PrintButton from "../../components/print/PrintButton";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import StatusBadge from "../../components/ui/StatusBadge";
import useLoadData from "../../hooks/useLoadData";
import useRouteMessage from "../../hooks/useRouteMessage";
import useSessionUser from "../../hooks/useSessionUser";
import { loadForPrint } from "../../utils/documentPrint";
import { isNotFoundError } from "../../utils/errors";
import { formatMonth } from "../../utils/format";
import { hasAnyPermission, hasPermission } from "../../utils/permissions";
import { getPayrollActions } from "./payrollActions";
import {
  CASH_LIST_KEYS,
  PAYROLL_TEXTS,
  getActionError,
  isNegativeError,
  isStaleError,
  negativeLines,
  negativeText,
} from "./payrollHelpers";
import {
  cancelPayroll,
  deletePayroll,
  getBranches,
  getCashAccounts,
  getMonthAdjustments,
  getPayroll,
  postPayroll,
  recalculatePayroll,
} from "./payrollsApi";
import PayrollFormModal from "./components/PayrollFormModal";
import PayrollInfo from "./components/PayrollInfo";
import PayrollLinesTable from "./components/PayrollLinesTable";
import PayslipPrint from "./components/PayslipPrint";

const LIST_LINK = "/payrolls";

async function loadPayroll(id) {
  try {
    return await getPayroll(id);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

// The edit modal's lists (branches for the read-only name, the cash boxes: null without the keys).
async function loadEditLists(canListCash) {
  const [branches, cashAccounts] = await Promise.all([getBranches(), canListCash ? getCashAccounts() : null]);
  return { branches, cashAccounts };
}

function PayrollDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useSessionUser();
  const canRecalculate = hasPermission(user, "payroll.create");
  const canReadAdjustments = hasPermission(user, "attendance.view");
  const canListCash = hasAnyPermission(user, CASH_LIST_KEYS);

  const { data: payroll, loading, error, refreshError, reload, refresh, setData } = useLoadData(() => loadPayroll(id), [id]);
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [stale, setStale] = useState(false); // the last post was refused: the data changed since the calculation
  const [highlightId, setHighlightId] = useState(null);
  const [editLists, setEditLists] = useState(null); // { branches, cashAccounts } while the edit modal is open
  const [recalculating, setRecalculating] = useState(false); // the «احسب تاني» of a refused post
  const ready = !loading && !error && payroll;

  // The bonus / penalty reasons of the month, for the payslips only (attendance.view; a failure → none).
  const branchId = payroll?.branchId ?? "";
  const month = payroll?.month ?? "";
  const adjustments = useLoadData(
    () => (canReadAdjustments && branchId ? loadForPrint(() => getMonthAdjustments(branchId, month)) : null),
    [canReadAdjustments, branchId, month],
  ).data;

  function clearMessages() {
    setActionError("");
    setStale(false);
    setHighlightId(null);
  }

  function showUpdated(updated, message) {
    setData(updated);
    clearMessages();
    showSuccessMessage(message);
  }

  function showActionError(err, action) {
    hideSuccessMessage();
    const negative = negativeLines(payroll)[0];
    setActionError(getActionError(err, action, negative?.employee?.fullName ?? ""));
    setStale(action === "post" && isStaleError(err));
    setHighlightId(action === "post" && isNegativeError(err) ? (negative?.id ?? null) : null);
    refresh();
  }

  async function handleRecalculate() {
    try {
      showUpdated(await recalculatePayroll(payroll.id), "اتحسب المسير تاني من البيانات الحالية: راجع الأرقام قبل الصرف");
    } catch (err) {
      showActionError(err, "recalculate");
    }
  }

  async function handlePost() {
    try {
      const posted = await postPayroll(payroll.id);
      const entry = posted.journalEntry?.code ? ` — القيد ${posted.journalEntry.code}` : "";
      showUpdated(posted, `اتصرفت رواتب ${formatMonth(posted.month)} لـ ${posted.branch?.name ?? "الفرع"}${entry}`);
    } catch (err) {
      showActionError(err, "post");
    }
  }

  async function handleCancel() {
    try {
      showUpdated(await cancelPayroll(payroll.id), `اتلغى المسير ${payroll.code}: القيد اتعكس، والأقساط رجعت للسلف، والشهر اتفتح`);
    } catch (err) {
      showActionError(err, "cancel");
    }
  }

  async function handleDelete() {
    try {
      await deletePayroll(payroll.id);
      navigate(LIST_LINK, { state: { successMessage: `اتمسح المسير ${payroll.code}` } });
    } catch (err) {
      showActionError(err, "delete");
    }
  }

  // «احسب تاني» next to a refused post's message (never chained to the post).
  async function recalculateAfterStale() {
    setRecalculating(true);
    await handleRecalculate();
    setRecalculating(false);
  }

  // تعديل: the lists load first (the buttons wait; a failure is shown like any action error).
  async function handleEdit() {
    try {
      setEditLists(await loadEditLists(canListCash));
    } catch (err) {
      showActionError(err, "edit");
    }
  }

  async function refreshEditLists() {
    try {
      setEditLists(await loadEditLists(canListCash));
    } catch {
      // The modal keeps its lists: the save error is already on screen.
    }
  }

  function renderAlerts() {
    const negative = negativeLines(payroll);
    return (
      <>
        {payroll.status === "DRAFT" && (
          <Alert type="warning" className="mb-4">
            {PAYROLL_TEXTS.draftNote}
          </Alert>
        )}
        {payroll.status === "DRAFT" && negative.length > 0 && (
          <Alert type="error" className="mb-4">
            {negativeText(negative.map((line) => line.employee?.fullName).join(" و"))}. المسير مايتصرفش بالشكل ده: عدّل
            الجزاء، واضغط «احسب تاني».
          </Alert>
        )}
      </>
    );
  }

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!payroll) {
      return (
        <EmptyState
          message={PAYROLL_TEXTS.notFound}
          action={
            <Button to={LIST_LINK} variant="secondary">
              العودة إلى مسير الرواتب
            </Button>
          }
        />
      );
    }
    return (
      <>
        {renderAlerts()}
        <PayrollInfo payroll={payroll} />
        <h2 className="mb-2 text-base font-semibold text-slate-900">الموظفين</h2>
        <PayrollLinesTable payroll={payroll} highlightId={highlightId} />
      </>
    );
  }

  const title = ready ? (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span>
        مسير رواتب <span dir="ltr">{payroll.code}</span>
      </span>
      <StatusBadge status={payroll.status} />
    </span>
  ) : (
    "مسير رواتب"
  );
  const actions = ready
    ? getPayrollActions(payroll, {
        onRecalculate: handleRecalculate,
        onEdit: handleEdit,
        onPost: handlePost,
        onDelete: handleDelete,
        onCancel: handleCancel,
      })
    : [];

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={title}
          subtitle={ready ? `${payroll.branch?.name ?? ""} — ${formatMonth(payroll.month)}` : undefined}
          back={{ to: LIST_LINK, label: "مسير الرواتب" }}
          action={
            <>
              {ready && (
                <>
                  <DocumentActions key={payroll.status} actions={actions} />
                  <DocumentEntriesButton sourceType="PY" document={payroll} />
                  <AuditLogButton entityType="Payroll" record={payroll} />
                </>
              )}
              <PrintButton disabled={!ready} label="طباعة مفردات المرتب" />
            </>
          }
        />
        {successMessage && (
          <Alert type="success" className="mb-4" onClose={hideSuccessMessage}>
            {successMessage}
          </Alert>
        )}
        {actionError && (
          <Alert type="error" className="mb-4" onClose={clearMessages}>
            <span>{actionError}</span>
            {stale && canRecalculate && ready && payroll.status === "DRAFT" && (
              <span className="ms-3 inline-block">
                <Button size="sm" variant="secondary" onClick={recalculateAfterStale} loading={recalculating}>
                  احسب تاني
                </Button>
              </span>
            )}
          </Alert>
        )}
        {refreshError && (
          <Alert type="error" className="mb-4">
            {refreshError}
          </Alert>
        )}
        {renderContent()}
      </div>
      {ready && <PayslipPrint payroll={payroll} adjustments={adjustments} />}
      {editLists && ready && (
        <PayrollFormModal
          payroll={payroll}
          branches={editLists.branches}
          cashAccounts={editLists.cashAccounts}
          onClose={() => setEditLists(null)}
          onSaved={(saved) => {
            setEditLists(null);
            showUpdated(saved, `اتحفظ تعديل المسير ${saved.code}`);
          }}
          onRefreshLists={refreshEditLists}
        />
      )}
    </>
  );
}

export default PayrollDetails;
