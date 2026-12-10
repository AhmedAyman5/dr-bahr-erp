// «التوصيلات» of a vehicle day (week7flow §11.4, decision 16): the POSTED sales invoices (made in the office) the
// driver took to their customers, each with a tick «اتسلّمت» (unticked = came back without delivery: the same invoice
// can go out again another day). The invoice itself never changes.
// While the day is open (and with vehicle-days.create) the list is edited here: tick / untick, remove, «إضافة فاتورة»
// (a POSTED invoice of the day's branch: GET /sales-invoices?status=POSTED&branchId=…, sales-invoices.view). EVERY
// change sends the WHOLE list (PUT replaces it): onSave(list) → the page saves and shows the day the server returns.
// Usage: <DeliveriesCard day={day} editable={…} canPickInvoices={…} saving={…} onSave={(list) => …} />
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import SectionCard from "../../../components/documents/SectionCard";
import AmountCell from "../../../components/ui/AmountCell";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import SearchSelect from "../../../components/ui/SearchSelect";
import SourceDocumentLink from "../../../components/ui/SourceDocumentLink";
import useLoadData from "../../../hooks/useLoadData";
import { formatDay, formatMoney } from "../../../utils/format";
import { getPostedSalesInvoices } from "../vehicleDaysApi";

// The day's deliveries as the list that is sent (+ code / customer / net for the screen).
function toList(day) {
  return (day.deliveries ?? []).map((item) => ({
    salesInvoiceId: item.salesInvoiceId,
    delivered: item.delivered,
    notes: item.notes,
    code: item.salesInvoice?.code ?? "",
    customerName: item.salesInvoice?.customer?.name ?? "-",
    netTotal: item.salesInvoice?.netTotal ?? null,
  }));
}

// The invoice picker (open while adding): the branch's POSTED invoices that are not in the list yet.
function InvoicePicker({ branchId, taken, saving, onAdd, onCancel }) {
  const invoices = useLoadData(() => getPostedSalesInvoices(branchId), [branchId]);
  const [invoiceId, setInvoiceId] = useState("");
  const options = (invoices.data ?? [])
    .filter((invoice) => !taken.includes(invoice.id))
    .map((invoice) => ({
      value: invoice.id,
      label: `${invoice.code} — ${invoice.customer?.name ?? ""}`,
      sub: `${formatDay(invoice.invoiceDate)} · ${formatMoney(invoice.netTotal)}`,
    }));

  function add() {
    const invoice = invoices.data.find((item) => item.id === invoiceId);
    if (invoice) onAdd(invoice);
  }

  return (
    <div className="mb-3 flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="min-w-64 flex-1">
        <SearchSelect
          label="فاتورة بيع مُرحّلة من فرع اليومية"
          value={invoiceId}
          onChange={setInvoiceId}
          options={options}
          placeholder={invoices.loading ? "جارٍ التحميل..." : "اختر الفاتورة"}
          error={invoices.error}
          disabled={invoices.loading || saving}
        />
      </div>
      <Button onClick={add} disabled={!invoiceId} loading={saving}>
        إضافة
      </Button>
      <Button variant="secondary" onClick={onCancel} disabled={saving}>
        رجوع
      </Button>
    </div>
  );
}

function DeliveriesCard({ day, editable, canPickInvoices, saving, onSave }) {
  const [picking, setPicking] = useState(false);
  const list = toList(day);

  function toggle(index) {
    onSave(list.map((item, at) => (at === index ? { ...item, delivered: !item.delivered } : item)));
  }

  function remove(index) {
    onSave(list.filter((_, at) => at !== index));
  }

  async function add(invoice) {
    const added = {
      salesInvoiceId: invoice.id,
      delivered: true,
      notes: null,
      code: invoice.code,
      customerName: invoice.customer?.name ?? "-",
      netTotal: invoice.netTotal,
    };
    if (await onSave([...list, added])) setPicking(false);
  }

  const columns = [
    {
      key: "code",
      label: "الفاتورة",
      render: (row) => <SourceDocumentLink movement={{ sourceType: "SI", sourceId: row.salesInvoiceId, sourceCode: row.code }} />,
    },
    { key: "customer", label: "العميل", render: (row) => row.customerName },
    { key: "netTotal", label: "الصافي", render: (row) => <AmountCell value={row.netTotal} /> },
    {
      key: "delivered",
      label: "اتسلّمت",
      render: (row, index) =>
        editable ? (
          <input
            type="checkbox"
            checked={row.delivered}
            onChange={() => toggle(index)}
            disabled={saving}
            aria-label={`اتسلّمت ${row.code}`}
            className="h-4 w-4 accent-primary"
          />
        ) : (
          <span className={row.delivered ? "text-green-700" : "text-slate-500"}>{row.delivered ? "✓ اتسلّمت" : "رجعت"}</span>
        ),
    },
  ];

  return (
    <SectionCard title="التوصيلات">
      {editable && canPickInvoices && !picking && (
        <div className="mb-3 flex justify-end">
          <Button variant="secondary" onClick={() => setPicking(true)} disabled={saving}>
            <Plus size={16} />
            إضافة فاتورة
          </Button>
        </div>
      )}
      {picking && (
        <InvoicePicker
          branchId={day.branchId}
          taken={list.map((item) => item.salesInvoiceId)}
          saving={saving}
          onAdd={add}
          onCancel={() => setPicking(false)}
        />
      )}
      {list.length === 0 ? (
        <p className="text-sm text-slate-500">مفيش فواتير متسجلة للتوصيل في اليومية دي.</p>
      ) : (
        <DataTable
          columns={columns}
          rows={list}
          rowKey="salesInvoiceId"
          dense
          actionsLabel="حذف"
          renderActions={
            editable
              ? (row, index) => (
                  <Button
                    variant="danger-ghost"
                    size="icon"
                    title="شيل من التوصيلات"
                    aria-label={`شيل ${row.code} من التوصيلات`}
                    onClick={() => remove(index)}
                    disabled={saving}
                  >
                    <Trash2 size={16} />
                  </Button>
                )
              : undefined
          }
        />
      )}
    </SectionCard>
  );
}

export default DeliveriesCard;
