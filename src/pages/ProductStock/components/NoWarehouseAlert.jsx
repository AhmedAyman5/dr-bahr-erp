// The amber hint of the stock page when there is no warehouse to choose: a scoped user whose account has no branch
// (NO_BRANCH_TEXT), else "add a warehouse first" + a link to the warehouses page (nothing when that page is refused).
// Usage: {noInventories && <NoWarehouseAlert noBranch={isScopedWithoutBranch(user)} />}
import Alert from "../../../components/ui/Alert";
import PageLink from "../../../components/ui/PageLink";
import { NO_BRANCH_TEXT } from "../../../utils/branchScope";

function NoWarehouseAlert({ noBranch }) {
  if (noBranch) {
    return (
      <Alert type="warning" className="mb-4">
        {NO_BRANCH_TEXT}
      </Alert>
    );
  }
  return (
    <Alert type="warning" className="mb-4">
      لعرض أرصدة المخزون يجب إضافة مخزن أولاً.{" "}
      <PageLink to="/inventories" className="font-medium text-primary underline hover:text-primary-hover" fallback={null}>
        إضافة مخزن
      </PageLink>
    </Alert>
  );
}

export default NoWarehouseAlert;
