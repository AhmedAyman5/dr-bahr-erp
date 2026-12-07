// الفرع* + المخزن* of a document header (two cells of the header grid): the warehouse list holds the chosen branch's
// warehouses only; a branch without warehouses shows "لا توجد مخازن في هذا الفرع" + a link. What a branch change does
// to the warehouse (cleared, or the branch's only warehouse chosen) is up to the page (onBranchChange).
// A saved branch / warehouse that is no longer active shows as "<name> (محذوف)" in gray.
// Branch scope (Week 5): the page passes the SCOPED lists (utils/branchScope scopeFormLists); for a scoped user the
// branch Select is shown disabled (his branch, preselected on a new form by the page's "only branch" rule).
// Usage:
//   <BranchWarehouseFields
//     form={form} errors={errors}                         // form.branchId / form.warehouseId, errors of both
//     branches={lists.branches} inventories={lists.inventories}
//     savedBranchName={invoice?.branch?.name} savedWarehouseName={invoice?.warehouse?.name}
//     disabled={saving}
//     onBranchChange={changeBranch} onWarehouseChange={(warehouseId) => onChange({ warehouseId })}
//   />
import useSessionUser from "../../hooks/useSessionUser";
import { isBranchScoped } from "../../utils/permissions";
import PageLink from "../ui/PageLink";
import Select from "../ui/Select";
import { getBranchWarehouses, withMissing } from "../../utils/documents";

function BranchWarehouseFields({
  form,
  errors,
  branches,
  inventories,
  savedBranchName,
  savedWarehouseName,
  disabled,
  onBranchChange,
  onWarehouseChange,
}) {
  const branchLocked = isBranchScoped(useSessionUser());
  const branchOptions = withMissing(
    branches.map((branch) => ({ value: branch.id, label: branch.name })),
    form.branchId,
    savedBranchName,
  );
  const branchWarehouses = getBranchWarehouses(inventories, form.branchId);
  const warehouseOptions = withMissing(
    branchWarehouses.map((inventory) => ({ value: inventory.id, label: inventory.name })),
    form.warehouseId,
    savedWarehouseName,
  );

  return (
    <>
      <Select
        label="الفرع"
        required
        value={form.branchId}
        onChange={(event) => onBranchChange(event.target.value)}
        options={branchOptions.options}
        placeholder="اختر الفرع"
        error={errors.branchId}
        readOnly={disabled || branchLocked}
        selectClassName={branchOptions.missing ? "text-slate-400" : ""}
      />
      <div>
        <Select
          label="المخزن"
          required
          value={form.warehouseId}
          onChange={(event) => onWarehouseChange(event.target.value)}
          options={warehouseOptions.options}
          placeholder="اختر المخزن"
          error={errors.warehouseId}
          readOnly={!form.branchId || disabled}
          selectClassName={warehouseOptions.missing ? "text-slate-400" : ""}
        />
        {form.branchId && branchWarehouses.length === 0 && (
          <p className="mt-1 text-xs text-amber-700">
            لا توجد مخازن في هذا الفرع.{" "}
            <PageLink to="/inventories" className="font-medium underline" fallback={null}>
              صفحة المخازن
            </PageLink>
          </p>
        )}
      </div>
    </>
  );
}

export default BranchWarehouseFields;
