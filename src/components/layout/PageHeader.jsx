// Usage:
//   <PageHeader title="الفروع" subtitle="إدارة فروع الشركة" action={<Button>إضافة فرع</Button>} />
//   Sub-pages (document form / details): a small back link above the title.
//   <PageHeader title={...} back={{ to: "/purchase-quotations", label: "عروض أسعار الشراء" }} />
// title may be JSX (e.g. the document code + a StatusBadge). action may hold several buttons (a fragment): they
// wrap to a second row when the header is too narrow. The back link is hidden when its page is refused (Week 5).
// A page with a help entry (help/registry.js) gets a "?" right after its title (HelpButton): nothing to pass.
// The big icon before the title (prompt 103): the page's Sidebar link icon in its section color (a details / form
// page → its list's link; "/" the theme's primary; /help a neutral book: utils/sectionColors.js getPageBadge). Nothing
// to pass; `icon` = another icon (same color). Hidden in print.
// The back link is primary-HOVER (the darker shade): the plain primary is under 4.5:1 right on the page gradient.
import { Link, useLocation } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import useSessionUser from "../../hooks/useSessionUser";
import { canOpenPage } from "../../routes/pagePermissions";
import { getPageBadge } from "../../utils/sectionColors";
import HelpButton from "../help/HelpButton";
import IconBadge from "../ui/IconBadge";

function PageHeader({ title, subtitle, action, back, icon }) {
  const user = useSessionUser();
  const { pathname } = useLocation();
  const badge = getPageBadge(pathname);
  const badgeIcon = icon ?? badge?.icon;
  return (
    <div className="mb-6">
      {back && canOpenPage(user, back.to) && (
        // RTL: "back" points to the right.
        <Link
          to={back.to}
          className="mb-2 inline-flex items-center gap-1 rounded text-sm font-medium text-primary-hover outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <ArrowRight size={16} />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          {badgeIcon && <IconBadge icon={badgeIcon} color={badge?.color ?? "primary"} size="lg" />}
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
              <HelpButton />
            </div>
            {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
          </div>
        </div>
        {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
      </div>
    </div>
  );
}

export default PageHeader;
