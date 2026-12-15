// The amber hint of the products page when a product can't be added yet (products.manage): every product needs a
// category and a unit → links to add them (each only when the user may open that page).
// Usage: {cannotAdd && <AddFirstHint noCategories={noCategories} noUnits={noUnits} />}
import Alert from "../../../components/ui/Alert";
import PageLink from "../../../components/ui/PageLink";

const LINK_CLASS = "font-medium text-primary underline hover:text-primary-hover";

function AddFirstHint({ noCategories, noUnits }) {
  return (
    <Alert type="warning" className="mb-4">
      لإضافة صنف يجب إضافة تصنيف ووحدة أولاً.{" "}
      <span className="inline-flex gap-3">
        {noCategories && (
          <PageLink to="/categories" className={LINK_CLASS} fallback={null}>
            إضافة تصنيف
          </PageLink>
        )}
        {noUnits && (
          <PageLink to="/units" className={LINK_CLASS} fallback={null}>
            إضافة وحدة
          </PageLink>
        )}
      </span>
    </Alert>
  );
}

export default AddFirstHint;
