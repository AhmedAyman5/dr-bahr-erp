// The company block at the top of every printed page (documents: PrintDocument / PrintVoucher, reports:
// PrintHeader): the logo on the start side + the name (+ the English name) + address · phone · email + the tax
// number / commercial record, each only when set. From the cached settings (GET /settings once per page load);
// no settings → nothing.
// Usage: <CompanyPrintBlock />
import useCompanySettings from "../../hooks/useCompanySettings";

function CompanyPrintBlock() {
  const company = useCompanySettings();
  if (!company?.companyName && !company?.logo) return null;

  const contacts = [
    company.address && <span key="address">{company.address}</span>,
    company.phone && (
      <bdi key="phone" dir="ltr">
        {company.phone}
      </bdi>
    ),
    company.email && (
      <bdi key="email" dir="ltr">
        {company.email}
      </bdi>
    ),
  ].filter(Boolean);

  return (
    <div className="mb-3 flex items-center gap-4" data-company-block>
      {company.logo && <img src={company.logo} alt="شعار الشركة" className="max-h-20 w-auto object-contain" />}
      <div className="min-w-0">
        {company.companyName && <p className="text-lg font-bold text-slate-900">{company.companyName}</p>}
        {company.companyNameEn && (
          <p className="text-sm text-slate-600">
            <bdi dir="ltr">{company.companyNameEn}</bdi>
          </p>
        )}
        {contacts.length > 0 && (
          <p className="text-xs text-slate-600">
            {contacts.map((item, index) => (
              <span key={index}>
                {index > 0 && " · "}
                {item}
              </span>
            ))}
          </p>
        )}
        {(company.taxNumber || company.commercialRecord) && (
          <p className="text-xs text-slate-600">
            {company.taxNumber && (
              <span>
                الرقم الضريبي: <bdi dir="ltr">{company.taxNumber}</bdi>
              </span>
            )}
            {company.taxNumber && company.commercialRecord && " · "}
            {company.commercialRecord && (
              <span>
                السجل التجاري: <bdi dir="ltr">{company.commercialRecord}</bdi>
              </span>
            )}
          </p>
        )}
      </div>
    </div>
  );
}

export default CompanyPrintBlock;
