// فحص السلامة (/integrity-check): the server's self-check of the books (statements.txt section 5), read only.
// An overall banner + one CheckCard per check, in the server's order. "إعادة الفحص" runs it again WITHOUT the full
// spinner: the last result stays (dimmed) until the new one arrives. "ok": false = a backend bug or a manual database
// change, never the user's mistake: the page says to report it.
import { RefreshCw } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import useLoadData from "../../hooks/useLoadData";
import { formatCount } from "../../utils/format";
import { getIntegrity } from "./integrityApi";
import CheckCard from "./components/CheckCard";

const TITLE = "فحص السلامة";
const SUBTITLE = "فحص تلقائي يتأكد أن الدفاتر صحيحة. أي مشكلة هنا خطأ في البرنامج وليس من المستخدم — بلّغ الدعم الفني بالتفاصيل.";

function IntegrityCheck() {
  // reload() keeps the last answer in `data` while the new one loads (loading = true): used as a silent re-check.
  const { data, loading, error, reload } = useLoadData(getIntegrity);
  const running = loading && Boolean(data);

  const action = (
    <Button variant="secondary" onClick={reload} loading={running} disabled={loading}>
      <RefreshCw size={16} />
      إعادة الفحص
    </Button>
  );

  function renderContent() {
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!data) return <LoadingState message="جارٍ فحص الدفاتر..." />;

    const failed = data.checks.filter((check) => !check.ok).length;
    return (
      <div className={running ? "opacity-60" : ""}>
        {data.ok ? (
          <Alert type="success" className="mb-4">
            كل الفحوصات سليمة ✓
          </Alert>
        ) : (
          <Alert type="error" className="mb-4">
            يوجد {formatCount(failed, "فحص به مشكلة", "فحوصات بها مشكلة")} — بلّغ الدعم الفني بالتفاصيل
          </Alert>
        )}
        {data.checks.map((check) => (
          <CheckCard key={check.name} check={check} />
        ))}
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={TITLE} subtitle={SUBTITLE} action={data ? action : null} />
      {renderContent()}
    </div>
  );
}

export default IntegrityCheck;
