// الرئيسية ("/", always allowed). With dashboard.view → the Dashboard (لوحة المتابعة), loaded LAZILY (its own chunk:
// this page stays in the main bundle); without it → the welcome card.
import { Suspense, lazy } from "react";
import PageHeader from "../../components/layout/PageHeader";
import LoadingState from "../../components/ui/LoadingState";
import useSessionUser from "../../hooks/useSessionUser";
import { hasPermission } from "../../utils/permissions";

const Dashboard = lazy(() => import("../Dashboard/Dashboard"));

function Home() {
  const user = useSessionUser();

  if (hasPermission(user, "dashboard.view")) {
    return (
      <div>
        <PageHeader title="الرئيسية" subtitle="لوحة المتابعة: مبيعات النهارده والشهر وأهم الأرقام" />
        <Suspense fallback={<LoadingState message="جارٍ تحميل لوحة المتابعة..." />}>
          <Dashboard />
        </Suspense>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="الرئيسية" subtitle="نظرة عامة على البرنامج" />

      <div className="rounded-card border border-surface-border bg-surface shadow-card p-6">
        <h2 className="text-lg font-semibold text-slate-900">
          مرحباً{user?.username ? `، ${user.username}` : ""}
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          أهلاً بك في برنامج إدارة الموارد. استخدم القائمة الجانبية للتنقل بين أقسام البرنامج.
        </p>
      </div>
    </div>
  );
}

export default Home;
