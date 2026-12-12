// The fields of the maintenance order form, in two cards: «بيانات الجهاز» (الفرع* · العميل* · الصنف* · فاتورة البيع ·
// الرقم التسلسلي · تاريخ الاستلام*) and «الصيانة» (الشكوى* · التاريخ المتوقع · الفني · التشخيص (edit) · ملاحظات).
// Only the fields: the state, validation and saving live in MaintenanceEditor.
// - locked (edit after «تم الاستلام»): customer / device / invoice / received date read only, with the reason.
// - A saved choice that is no longer active shows as "<name> (محذوف)" (its name from the order).
// - Under «فاتورة البيع»: the device must be on the chosen invoice (checked at once) + how the warranty is worked out.
import SectionCard from "../../../components/documents/SectionCard";
import DateInput from "../../../components/ui/DateInput";
import Input from "../../../components/ui/Input";
import SearchSelect from "../../../components/ui/SearchSelect";
import Select from "../../../components/ui/Select";
import Textarea from "../../../components/ui/Textarea";
import useSessionUser from "../../../hooks/useSessionUser";
import { toPartyOptions, withMissing } from "../../../utils/documents";
import { formatCount } from "../../../utils/format";
import { isBranchScoped } from "../../../utils/permissions";
import { NOT_ON_INVOICE_TEXT, SERIAL_MAX, TEXT_MAX, toInvoiceOptions } from "../maintenanceHelpers";

const GRID = "grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3";
const LOCKED_TEXT = "العميل والصنف وفاتورة البيع وتاريخ الاستلام بيتقفلوا بعد ما الأمر يبدأ صيانة";

function productOptions(products) {
  return products
    .filter((product) => product.itemType === "STOCK")
    .map((product) => ({
      value: product.id,
      label: product.name,
      sub: product.warrantyMonths > 0 ? `${product.code} · ضمان ${formatCount(product.warrantyMonths, "شهر", "شهور")}` : product.code,
      keywords: `${product.code} ${product.barcode ?? ""}`,
    }));
}

// The gray line under «فاتورة البيع»: how the server will work the warranty out.
function WarrantyHint({ form, product }) {
  if (!form.salesInvoiceId) {
    return <p className="mt-1 text-xs text-slate-500">من غير فاتورة بيع الأمر هيبقى «برا الضمان».</p>;
  }
  if (product && !(product.warrantyMonths > 0)) {
    return <p className="mt-1 text-xs text-amber-700">الصنف ده مالوش مدة ضمان: الأمر هيبقى «برا الضمان».</p>;
  }
  return (
    <p className="mt-1 text-xs text-slate-500">
      الضمان بيتحسب من تاريخ الفاتورة ومدة ضمان الصنف
      {product ? ` (${formatCount(product.warrantyMonths, "شهر", "شهور")})` : ""}.
    </p>
  );
}

// employees / invoiceList = useLoadData results, or null without the permission (field hidden).
// notOnInvoice = the chosen invoice is loaded and the device is not on it (MaintenanceEditor).
function MaintenanceFields({ form, errors, lists, order, locked, disabled, employees, invoiceList, notOnInvoice, onChange, onDateChange }) {
  const scoped = isBranchScoped(useSessionUser());
  const isEdit = Boolean(order);
  const branch = withMissing(
    lists.branches.map((item) => ({ value: item.id, label: item.name })),
    form.branchId,
    order?.branch?.name,
  );
  const product = lists.products.find((item) => item.id === form.productId);
  const technician = withMissing(
    (employees?.data ?? []).map((employee) => ({ value: employee.id, label: employee.fullName })),
    employees?.loading ? "" : form.technicianId,
    order?.technician?.fullName,
  );

  function renderInvoice() {
    if (locked) {
      return <Input label="فاتورة البيع" value={order.salesInvoice?.code ?? "من غير فاتورة"} readOnly dir="auto" />;
    }
    if (!invoiceList) return null;
    const options = toInvoiceOptions(invoiceList.data ?? []);
    const saved = order?.salesInvoice && order.salesInvoice.id === form.salesInvoiceId ? order.salesInvoice.code : "";
    return (
      <div>
        <SearchSelect
          label="فاتورة البيع"
          value={form.salesInvoiceId}
          onChange={(salesInvoiceId) => onChange({ salesInvoiceId })}
          options={options}
          emptyLabel="من غير فاتورة"
          placeholder={form.customerId ? "اختار فاتورة البيع اللي الجهاز اتباع بيها" : "اختار العميل الأول"}
          missingLabel={saved || "(محذوفة)"}
          error={errors.salesInvoiceId || (notOnInvoice ? NOT_ON_INVOICE_TEXT : "")}
          disabled={disabled || !form.customerId || invoiceList.loading}
        />
        {!errors.salesInvoiceId && !notOnInvoice && <WarrantyHint form={form} product={product} />}
      </div>
    );
  }

  return (
    <>
      <SectionCard title="بيانات الجهاز">
        <div className={GRID}>
          <Select
            label="الفرع"
            required
            value={form.branchId}
            onChange={(event) => onChange({ branchId: event.target.value })}
            options={branch.options}
            placeholder="اختر الفرع"
            error={errors.branchId}
            readOnly={disabled || isEdit || scoped}
            selectClassName={branch.missing ? "text-slate-400" : ""}
          />
          <SearchSelect
            label="العميل"
            required
            value={form.customerId}
            onChange={(customerId) => onChange({ customerId })}
            options={toPartyOptions(lists.customers)}
            placeholder="ابحث باسم العميل أو الكود"
            missingLabel={order?.customer ? `${order.customer.name} (محذوف)` : "(محذوف)"}
            error={errors.customerId}
            disabled={disabled || locked}
          />
          <SearchSelect
            label="الصنف"
            required
            value={form.productId}
            onChange={(productId) => onChange({ productId })}
            options={productOptions(lists.products)}
            placeholder="الجهاز اللي العميل جابه"
            missingLabel={order?.product ? `${order.product.name} (محذوف)` : "(محذوف)"}
            error={errors.productId}
            disabled={disabled || locked}
          />
          {renderInvoice()}
          <Input
            label="الرقم التسلسلي"
            value={form.serialNumber}
            onChange={(event) => onChange({ serialNumber: event.target.value })}
            maxLength={SERIAL_MAX}
            dir="ltr"
            autoComplete="off"
            error={errors.serialNumber}
            disabled={disabled}
          />
          <DateInput
            label="تاريخ الاستلام"
            required
            value={form.receivedDate}
            onChange={(value, meta) => onDateChange("receivedDate", value, meta)}
            error={errors.receivedDate}
            disabled={disabled || locked}
          />
        </div>
        {locked && <p className="mt-3 text-xs text-slate-500">{LOCKED_TEXT}</p>}
      </SectionCard>

      <SectionCard title="الصيانة">
        <div className={GRID}>
          <Textarea
            label="الشكوى"
            required
            className="sm:col-span-2"
            rows={2}
            maxLength={TEXT_MAX}
            value={form.complaint}
            onChange={(event) => onChange({ complaint: event.target.value })}
            placeholder="كلام العميل: الجهاز فيه إيه"
            error={errors.complaint}
            disabled={disabled}
          />
          <DateInput
            label="التاريخ المتوقع"
            value={form.expectedDate}
            onChange={(value, meta) => onDateChange("expectedDate", value, meta)}
            error={errors.expectedDate}
            disabled={disabled}
          />
          {employees && (
            <Select
              label="الفني"
              value={form.technicianId}
              onChange={(event) => onChange({ technicianId: event.target.value })}
              options={technician.options}
              placeholder={employees.loading ? "جارٍ التحميل..." : form.branchId ? "من غير فني" : "اختر الفرع الأول"}
              error={errors.technicianId || employees.error}
              readOnly={disabled || !form.branchId || employees.loading}
              selectClassName={technician.missing ? "text-slate-400" : ""}
            />
          )}
          {isEdit && (
            <Textarea
              label="التشخيص"
              className="sm:col-span-2"
              rows={2}
              maxLength={TEXT_MAX}
              value={form.diagnosis}
              onChange={(event) => onChange({ diagnosis: event.target.value })}
              placeholder="الفني لقى إيه"
              error={errors.diagnosis}
              disabled={disabled}
            />
          )}
          <Textarea
            label="ملاحظات"
            className="sm:col-span-2 lg:col-span-3"
            rows={2}
            maxLength={TEXT_MAX}
            value={form.notes}
            onChange={(event) => onChange({ notes: event.target.value })}
            error={errors.notes}
            disabled={disabled}
          />
        </div>
      </SectionCard>
    </>
  );
}

export default MaintenanceFields;
