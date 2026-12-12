// «فاتورة الأجرة» of an order OUT of warranty (no parts on the order): the customer pays a NORMAL sales invoice
// («أجرة صيانة» + the parts), made and posted on the sales invoice screen, then linked here (PATCH chargeInvoiceId;
// null unlinks). Only while the order is open, with maintenance.create; the list = the POSTED invoices of the order's
// customer (sales-invoices.view). «فاتورة أجرة جديدة» = a plain link to the new sales invoice form (it reads no query:
// the customer and the branch are chosen there).
import { useState } from "react";
import { Link2, Plus, Unlink } from "lucide-react";
import SectionCard from "../../../components/documents/SectionCard";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import PageLink from "../../../components/ui/PageLink";
import SearchSelect from "../../../components/ui/SearchSelect";
import useLoadData from "../../../hooks/useLoadData";
import useSessionUser from "../../../hooks/useSessionUser";
import { formatDay, formatMoney } from "../../../utils/format";
import { hasPermission } from "../../../utils/permissions";
import { OUT_OF_WARRANTY_TEXT, getMaintenanceErrorMessage } from "../maintenanceErrors";
import { OPEN_STATUSES, toInvoiceOptions } from "../maintenanceHelpers";
import { getCustomerInvoices, linkChargeInvoice } from "../maintenanceOrdersApi";

// onLinked(updated, message) → the page shows the order the server returned + the message.
function ChargeInvoiceCard({ order, onLinked }) {
  const user = useSessionUser();
  const open = OPEN_STATUSES.includes(order.status);
  const canChange = open && hasPermission(user, "maintenance.create");
  const canPick = canChange && !order.chargeInvoice && hasPermission(user, "sales-invoices.view");
  const invoices = useLoadData(() => (canPick ? getCustomerInvoices(order.customerId) : []), [order.customerId, canPick]);
  const [chosenId, setChosenId] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  // Invoices already linked to THIS order are not offered again; another order's are refused by the server (409).
  const options = toInvoiceOptions(invoices.data ?? []);

  async function link(chargeInvoiceId) {
    setSaving(true);
    setError("");
    try {
      const updated = await linkChargeInvoice(order.id, chargeInvoiceId);
      setChosenId("");
      onLinked(
        updated,
        chargeInvoiceId ? `تم ربط فاتورة الأجرة ${updated.chargeInvoice?.code ?? ""} بالأمر` : "تم فك ربط فاتورة الأجرة",
      );
    } catch (err) {
      setError(getMaintenanceErrorMessage(err, { action: "link" }));
      invoices.refresh();
    }
    setSaving(false);
  }

  function renderLinked() {
    const invoice = order.chargeInvoice;
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-slate-700">فاتورة الأجرة:</span>
        <PageLink to={`/sales-invoices/${invoice.id}`} dir="ltr" className="font-medium text-primary hover:underline">
          {invoice.code}
        </PageLink>
        <span className="text-sm text-slate-500">
          {formatDay(invoice.invoiceDate)} · الصافي <span dir="ltr">{formatMoney(invoice.netTotal)}</span>
        </span>
        {canChange && (
          <Button variant="ghost" size="sm" onClick={() => link(null)} loading={saving}>
            <Unlink size={14} />
            فك الربط
          </Button>
        )}
      </div>
    );
  }

  function renderPicker() {
    return (
      <>
        <p className="mb-3 text-sm text-slate-600">
          اعمل فاتورة بيع للعميل فيها أجرة الصيانة والقطع ورحّلها، وبعدين اربطها هنا.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <Button to="/sales-invoices/new" variant="secondary">
            <Plus size={16} />
            فاتورة أجرة جديدة
          </Button>
          {canPick && (
            <>
              <SearchSelect
                label="فاتورة الأجرة"
                value={chosenId}
                onChange={setChosenId}
                options={options}
                placeholder={invoices.loading ? "جارٍ التحميل..." : "فواتير العميل المرحّلة"}
                error={invoices.error}
                disabled={saving || invoices.loading}
                className="w-80 max-w-full"
              />
              <Button onClick={() => link(chosenId)} loading={saving} disabled={!chosenId}>
                <Link2 size={16} />
                ربط فاتورة الأجرة
              </Button>
            </>
          )}
        </div>
      </>
    );
  }

  return (
    <SectionCard title="فاتورة الأجرة">
      <Alert type="warning" className="mb-3">
        {OUT_OF_WARRANTY_TEXT}
      </Alert>
      {error && (
        <Alert type="error" className="mb-3">
          {error}
        </Alert>
      )}
      {order.chargeInvoice ? renderLinked() : canChange ? renderPicker() : <p className="text-sm text-slate-500">مفيش فاتورة أجرة مربوطة بالأمر.</p>}
    </SectionCard>
  );
}

export default ChargeInvoiceCard;
