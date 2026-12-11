// New / edit sales invoice (فاتورة بيع): /sales-invoices/new and /sales-invoices/:id/edit.
// A FULL PAGE (not a modal), like the purchase invoice form. This file loads the data and shows the page states;
// the form itself is components/InvoiceEditor (it starts from the loaded data).
//
// Edit: only a DRAFT invoice (week3flow §6.2); another status → a message + "عرض التفاصيل".
// An unknown / deleted id → "فاتورة البيع غير موجودة أو محذوفة".
// A draft made from a quotation shows "من عرض السعر SQ-…" (a link) under the title.
import { useParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageLink from "../../components/ui/PageLink";
import StatusBadge from "../../components/ui/StatusBadge";
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { getDefaultTaxText } from "../../services/companySettings";
import { loadLinesUnits } from "../../hooks/useProductUnits";
import { scopeFormLists } from "../../utils/branchScope";
import { hasPermission } from "../../utils/permissions";
import { isNotFoundError } from "../../utils/errors";
import { DOCUMENT_STATUSES, getLabel } from "../../utils/labels";
import { withoutDamaged } from "../../utils/warehouses";
import {
  getBranches,
  getCurrencies,
  getCustomers,
  getInventories,
  getProductUnits,
  getProducts,
  getSalesInvoice,
  getVehicles,
} from "./salesInvoicesApi";
import { EDITABLE_STATUSES } from "./invoiceForm";
import InvoiceEditor from "./components/InvoiceEditor";

const LIST_LINK = "/sales-invoices";

// The invoice, or null when it does not exist (404): the page shows "not found" instead of an error.
async function loadInvoice(id) {
  try {
    return await getSalesInvoice(id);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

// The warehouses of the vehicles (Week 7): only with vehicles.view; a failure → none (it is only a hint).
async function loadVanWarehouseIds(canListVehicles) {
  if (!canListVehicles) return [];
  try {
    return (await getVehicles()).map((vehicle) => vehicle.warehouseId);
  } catch {
    return [];
  }
}

// Everything the form needs. Edit: also the units of every product already on the lines. The damaged-goods warehouse
// is refused here (Week 8): never one of the options.
async function loadFormData(id, canListVehicles) {
  const [customers, branches, inventories, products, currencies, invoice, defaultTax, vanWarehouseIds] = await Promise.all([
    getCustomers(),
    getBranches(),
    getInventories(),
    getProducts(),
    getCurrencies(),
    id ? loadInvoice(id) : null,
    // A NEW form only: the company's default tax ("0" when the settings can't be read).
    id ? null : getDefaultTaxText(),
    loadVanWarehouseIds(canListVehicles),
  ]);
  const units = invoice && EDITABLE_STATUSES.includes(invoice.status) ? await loadLinesUnits(invoice.lines, getProductUnits) : {};
  const lists = { customers, branches, inventories: withoutDamaged(inventories), products, currencies, vanWarehouseIds };
  return { lists, invoice, units, defaultTax };
}

function SalesInvoiceForm() {
  // Branch scope (Week 5): the branch / warehouse OPTIONS of a scoped user = his branch only.
  const user = useSessionUser();
  const { id } = useParams();
  const isEdit = Boolean(id);
  const canListVehicles = hasPermission(user, "vehicles.view");
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(
    () => loadFormData(id, canListVehicles),
    [id ?? "", canListVehicles],
  );
  const invoice = data?.invoice ?? null;
  const ready = !loading && !error && data;

  const title =
    isEdit && ready && invoice ? (
      <span className="inline-flex flex-wrap items-center gap-3">
        <span>
          تعديل فاتورة البيع <span dir="ltr">{invoice.code}</span>
        </span>
        <StatusBadge status={invoice.status} />
      </span>
    ) : isEdit ? (
      "تعديل فاتورة البيع"
    ) : (
      "فاتورة بيع جديدة"
    );
  const quotation = invoice?.convertedFromQuotation;
  const subtitle = quotation ? (
    <>
      من عرض السعر{" "}
      <PageLink to={`/sales-quotations/${quotation.id}`} dir="ltr" className="font-medium text-primary hover:underline">
        {quotation.code}
      </PageLink>
    </>
  ) : null;
  const back =
    isEdit && invoice
      ? { to: `/sales-invoices/${invoice.id}`, label: `فاتورة البيع ${invoice.code}` }
      : { to: LIST_LINK, label: "فواتير البيع" };

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (isEdit && !invoice) {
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
    if (isEdit && !EDITABLE_STATUSES.includes(invoice.status)) {
      return (
        <EmptyState
          message={`لا يمكن تعديل هذه الفاتورة لأن حالتها «${getLabel(DOCUMENT_STATUSES, invoice.status)}»`}
          action={
            <Button to={`/sales-invoices/${invoice.id}`} variant="secondary">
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
        <InvoiceEditor
          key={id ?? "new"}
          invoice={invoice}
          lists={scopeFormLists(user, data.lists)}
          initialUnits={data.units}
          defaultTax={data.defaultTax}
          onRefreshLists={refresh}
        />
      </>
    );
  }

  return (
    <div>
      <PageHeader title={title} subtitle={subtitle} back={back} />
      {renderContent()}
    </div>
  );
}

export default SalesInvoiceForm;
