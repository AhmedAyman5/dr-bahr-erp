// A text link to ANOTHER module's page (a document number, a party's statement, a ledger, ...): a react-router Link
// when the session user may open that page (routes/pagePermissions.js canOpenPage, the "?…" part ignored), else the
// same text as a plain <span> (dir / title kept), so the value is still read but nothing leads to "ليس لديك صلاحية".
// Usage:
//   <PageLink to={`/sales-invoices/${id}`} dir="ltr">SI-2026-000003</PageLink>        // the default link classes
//   <PageLink to={`/customers/${id}/statement`} className="text-xs font-medium text-primary ...">كشف الحساب</PageLink>
//   textClassName = the classes of the plain text (default none: it inherits the text around it).
//   fallback = what to show instead when refused (default: the children as plain text). fallback={null} hides a
//   link that only invites an action ("إضافة فرع", "صفحة المخازن" in an alert).
// A link inside the module the user is already viewing (list → its own details) may stay a plain Link.
import { Link } from "react-router-dom";
import useSessionUser from "../../hooks/useSessionUser";
import { canOpenPage } from "../../routes/pagePermissions";

export const PAGE_LINK_CLASSES =
  "rounded font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40";

function PageLink({ to, children, className = PAGE_LINK_CLASSES, textClassName, dir, title, fallback, ...rest }) {
  const user = useSessionUser();
  if (!canOpenPage(user, to)) {
    if (fallback !== undefined) return fallback;
    return (
      <span dir={dir} title={title} className={textClassName}>
        {children}
      </span>
    );
  }
  return (
    <Link to={to} dir={dir} title={title} className={className} {...rest}>
      {children}
    </Link>
  );
}

export default PageLink;
