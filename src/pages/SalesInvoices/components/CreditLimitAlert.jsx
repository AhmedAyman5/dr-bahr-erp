// The amber "تجاوز الحد الائتماني" alert of a DRAFT sales invoice's details (ترحيل is disabled meanwhile).
// excess = getCreditLimitExcess(invoice, customer) (creditLimit.js), never null here.
import Alert from "../../../components/ui/Alert";
import PageLink from "../../../components/ui/PageLink";
import { formatMoney } from "../../../utils/format";

function Amount({ value }) {
  return <span dir="ltr">{formatMoney(value)}</span>;
}

function CreditLimitAlert({ invoice, excess }) {
  return (
    <Alert type="warning" className="mb-4">
      تجاوز الحد الائتماني للعميل «{invoice.customer?.name}»: رصيده الآن <Amount value={excess.balance} /> + المتبقي
      من هذه الفاتورة <Amount value={excess.base} /> = <Amount value={excess.total} />، وهذا أكبر من الحد الائتماني{" "}
      <Amount value={excess.limit} />. قلّل الفاتورة أو زوّد المدفوع، أو سجّل سند قبض للعميل، أو ارفع حده الائتماني ثم
      رحّل.{" "}
      <PageLink to={`/sales-invoices/${invoice.id}/edit`} className="font-medium underline" fallback={null}>
        تعديل الفاتورة
      </PageLink>
    </Alert>
  );
}

export default CreditLimitAlert;
