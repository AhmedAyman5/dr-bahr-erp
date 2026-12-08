// إعدادات الشركة (/settings, settings.manage): the one settings row of the company — the print header of the invoices
// (name, logo, address, phone, tax number, footer) and the default tax of NEW invoices / quotations.
// This file loads the row and shows the page states; the form is components/SettingsEditor (it starts from the row).
// Docs: ../backend/doc/week5/settings.txt, FRONTEND_WEEK5_READ_FIRST PART 7.
import PageHeader from "../../components/layout/PageHeader";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import useLoadData from "../../hooks/useLoadData";
import { setCompanySettingsCache } from "../../services/companySettings";
import { getSettings } from "./companySettingsApi";
import SettingsEditor from "./components/SettingsEditor";

const SUBTITLE = "البيانات دي بتظهر في رأس الفواتير المطبوعة، والضريبة الافتراضية بتتحط في الفواتير الجديدة";

// A fresh GET; the shared cache follows it (the other screens see the same row).
async function loadSettings() {
  const settings = await getSettings();
  setCompanySettingsCache(settings);
  return settings;
}

function CompanySettings() {
  const { data, loading, error, reload } = useLoadData(loadSettings, []);

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    return <SettingsEditor settings={data} />;
  }

  return (
    <div>
      <PageHeader title="إعدادات الشركة" subtitle={SUBTITLE} />
      {renderContent()}
    </div>
  );
}

export default CompanySettings;
