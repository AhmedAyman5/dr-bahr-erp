// New / edit receipt or payment voucher: /<basePath>/new and /<basePath>/:id/edit (type from the route).
// A FULL PAGE like the documents. This file loads the data and shows the page states; the form itself is
// components/VoucherEditor (it starts from the loaded data).
//
// New: the query string may prefill it (links from a sales / purchase invoice or the customers / suppliers lists):
//   ?customer=<id> / ?supplier=<id> → that party · ?source=<invoice code> → the notes ("تحصيل فاتورة SI-…").
// Week 7 links: ?employee=<id>&amount=<debt> (the drivers report «سداد»: party «موظف» + the amount he owes) ·
//   ?account=<id> (a vehicle day's «عهدة الصبح»: party «حساب آخر» = the van's custody) · ?cash=<id> (its «تحصيل»:
//   the cash box = the van's custody) · ?branch=<id> · ?date=<YYYY-MM-DD> (the day's branch and date).
// Edit: only a DRAFT (week4flow §6.3); another status → a message + "عرض التفاصيل"; an unknown / deleted id (or a
// voucher of the other type) → "<singular> غير موجود أو محذوف". The query string is ignored on edit.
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
import { scopeFormLists } from "../../utils/branchScope";
import { hasPermission } from "../../utils/permissions";
import { isNotFoundError } from "../../utils/errors";
import { DOCUMENT_STATUSES, getLabel } from "../../utils/labels";
import { getVoucherType } from "./voucherTypes";
import {
  getBranches,
  getCashAccounts,
  getCustomers,
  getEmployees,
  getLeafAccounts,
  getSuppliers,
  getVoucher,
} from "./vouchersApi";
import VoucherEditor from "./components/VoucherEditor";

// The voucher, or null when it does not exist (404): the page shows "not found" instead of an error.
async function loadVoucher(config, id) {
  try {
    return await getVoucher(config, id);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

// Everything the form needs, in one request round. The employees (party «موظف», Week 7) only for a user who may
// list them (employees.view or users.manage, week7flow §8); else none (the party list stays empty).
async function loadFormData(config, id, canListEmployees) {
  const [branches, cashAccounts, customers, suppliers, accounts, employees, voucher] = await Promise.all([
    getBranches(),
    getCashAccounts(),
    getCustomers(),
    getSuppliers(),
    getLeafAccounts(),
    canListEmployees ? getEmployees() : [],
    id ? loadVoucher(config, id) : null,
  ]);
  return { lists: { branches, cashAccounts, customers, suppliers, accounts, employees }, voucher };
}

function VoucherForm({ type }) {
  // Branch scope (Week 5): the branch / warehouse OPTIONS of a scoped user = his branch only.
  const user = useSessionUser();
  const config = getVoucherType(type);
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [searchParams] = useSearchParams();
  // The prefill of the link, read once (new only).
  const [prefill] = useState(() =>
    isEdit
      ? {}
      : {
          customer: searchParams.get("customer") || "",
          supplier: searchParams.get("supplier") || "",
          source: searchParams.get("source") || "",
          employee: searchParams.get("employee") || "",
          amount: searchParams.get("amount") || "",
          account: searchParams.get("account") || "",
          cash: searchParams.get("cash") || "",
          branch: searchParams.get("branch") || "",
          date: searchParams.get("date") || "",
        },
  );
  const canListEmployees = hasPermission(user, "employees.view") || hasPermission(user, "users.manage");
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(
    () => loadFormData(config, id, canListEmployees),
    [id ?? "", canListEmployees],
  );
  const voucher = data?.voucher ?? null;
  const ready = !loading && !error && data;
  const listLink = config.basePath;

  const title =
    isEdit && ready && voucher ? (
      <span className="inline-flex flex-wrap items-center gap-3">
        <span>
          تعديل {config.singular} <span dir="ltr">{voucher.code}</span>
        </span>
        <StatusBadge status={voucher.status} />
      </span>
    ) : isEdit ? (
      `تعديل ${config.singular}`
    ) : (
      config.newLabel
    );
  const back =
    isEdit && voucher
      ? { to: `${listLink}/${voucher.id}`, label: `${config.singular} ${voucher.code}` }
      : { to: listLink, label: config.title };

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (isEdit && !voucher) {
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
    if (isEdit && voucher.status !== "DRAFT") {
      return (
        <EmptyState
          message={`لا يمكن تعديل ${config.singular} بحالة «${getLabel(DOCUMENT_STATUSES, voucher.status)}»`}
          action={
            <Button to={`${listLink}/${voucher.id}`} variant="secondary">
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
        <VoucherEditor
          key={id ?? "new"}
          config={config}
          voucher={voucher}
          lists={scopeFormLists(user, data.lists)}
          prefill={prefill}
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

export default VoucherForm;
