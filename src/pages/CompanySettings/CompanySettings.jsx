// إعدادات الشركة (/settings, settings.manage): the one settings row of the company — the print header of the invoices
// (name, logo, address, phone, tax number, footer), the brand of the Sidebar / tab (name + logo, prompt 90) and the
// default tax rate of a NEW product (Week 9: FRONTEND_WEEK9_READ_FIRST 0.4).
// This file loads the row and shows the page states; the form is components/SettingsEditor (it starts from the row).
// Docs: ../backend/doc/week5/settings.txt, FRONTEND_WEEK5_READ_FIRST PART 7.
// With audit.view the loader also asks who changed them last (GET /audit-logs, in parallel): "آخر تعديل: … بواسطة
// <username>". That call never blocks the page: a failure = no "بواسطة".
import PageHeader from "../../components/layout/PageHeader";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { setCompanySettingsCache } from "../../services/companySettings";
import { hasPermission } from "../../utils/permissions";
import { getLastSettingsChange, getSettings } from "./companySettingsApi";
import SettingsEditor from "./components/SettingsEditor";

const SUBTITLE = "البيانات دي بتظهر في رأس الفواتير المطبوعة، والضريبة الافتراضية بتتحط في الأصناف الجديدة";

// A fresh GET; the shared cache follows it (the other screens see the same row). + the last change's audit line
// (only with audit.view; its failure → null).
async function loadSettings(canSeeAudit) {
  const [settings, lastChange] = await Promise.all([
    getSettings(),
    canSeeAudit ? getLastSettingsChange().catch(() => null) : null,
  ]);
  setCompanySettingsCache(settings);
  return { settings, lastChange };
}

function CompanySettings() {
  const user = useSessionUser();
  const canSeeAudit = hasPermission(user, "audit.view");
  const { data, loading, error, reload } = useLoadData(() => loadSettings(canSeeAudit), [canSeeAudit]);

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    return (
      <SettingsEditor
        settings={data.settings}
        lastChangedBy={data.lastChange?.username ?? ""}
        savedBy={canSeeAudit ? (user?.username ?? "") : ""}
      />
    );
  }

  return (
    <div>
      <PageHeader title="إعدادات الشركة" subtitle={SUBTITLE} />
      {renderContent()}
    </div>
  );
}

export default CompanySettings;
