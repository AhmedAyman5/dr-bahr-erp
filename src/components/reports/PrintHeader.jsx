// The top of a printed report (Week 6, decision 15: printing is done in the browser). Hidden on screen
// (`hidden print:block`): the company logo + name + tax number / address (the company settings, GET /settings once
// per page load: services/companySettings; a failure → no company block), the report title, the active filters
// (`lines`) and "طُبع في <now> بواسطة <session username>".
// Usage: <PrintHeader title="تقرير قيمة المخزون" lines={["الفرع: كل الفروع", "المخزن: مخزن العبور"]} />
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { getCompanySettings } from "../../services/companySettings";
import { formatDateTime } from "../../utils/format";

// Never fails: no settings → null (the header just has no company block).
async function loadCompany() {
  try {
    return await getCompanySettings();
  } catch {
    return null;
  }
}

function CompanyBlock({ company }) {
  if (!company?.companyName && !company?.logo) return null;
  return (
    <div className="mb-3 flex items-center gap-3">
      {company.logo && <img src={company.logo} alt="" className="max-h-16 w-auto object-contain" />}
      <div>
        {company.companyName && <p className="text-base font-bold text-slate-900">{company.companyName}</p>}
        {company.taxNumber && (
          <p className="text-xs text-slate-600">
            الرقم الضريبي: <bdi dir="ltr">{company.taxNumber}</bdi>
          </p>
        )}
        {company.address && <p className="text-xs text-slate-600">{company.address}</p>}
      </div>
    </div>
  );
}

function PrintHeader({ title, lines = [] }) {
  const user = useSessionUser();
  const { data: company } = useLoadData(loadCompany, []);

  return (
    <div className="mb-4 hidden border-b border-slate-300 pb-3 print:block" data-print-header>
      <CompanyBlock company={company} />
      <p className="text-xl font-bold text-slate-900">{title}</p>
      {lines.length > 0 && <p className="mt-1 text-sm text-slate-700">{lines.join(" · ")}</p>}
      <p className="mt-1 text-xs text-slate-500">
        طُبع في {formatDateTime(new Date())} بواسطة <bdi dir="ltr">{user?.username}</bdi>
      </p>
    </div>
  );
}

export default PrintHeader;
