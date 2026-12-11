// The chart of accounts as a tree table (on DataTable): one row per visible account (accountTree.js
// getVisibleRows), indented by depth, a chevron on groups, neutral badges, the type and the balance.
// Week 8: a gray hint under 1102 البنك: the banks are added there (a child account with «خزنة / بنك»).
//
// Usage:
//   <AccountsTreeTable rows={rows} branchCashNames={branchCashNames} onToggle={toggle}
//     canManage={canManage} onAddChild={openAddChild} onEdit={openEdit} onDelete={setAccountToDelete} />
// A blocked action stays visible but disabled, its reason as the tooltip (on a wrapper: a disabled button shows
// no tooltip in every browser). canManage false (no accounts.manage) → no add / edit / delete at all; كشف حساب and
// السجل hide themselves when their page is refused.
import { ChevronDown, ChevronLeft, FileText, Folder, Lock, Pencil, Plus, Store, Trash2, Truck, Wallet } from "lucide-react";
import AuditLogButton from "../../../components/documents/AuditLogButton";
import BalanceCell from "../../../components/ui/BalanceCell";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import useSessionUser from "../../../hooks/useSessionUser";
import { canOpenAnyPage } from "../../../routes/pagePermissions";
import { BANKS_GROUP_ID, isVehicleCustody } from "../../../utils/accounts";
import { ACCOUNT_TYPES, getLabel } from "../../../utils/labels";
import { getAddChildBlock, getDeleteBlock } from "../accountTree";

// Indentation per tree level (rem: follows the font size).
const INDENT_REM = 1.5;

function AccountBadge({ icon: Icon, label, title }) {
  return (
    <span
      title={title}
      className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
    >
      <Icon size={12} />
      {label}
    </span>
  );
}

function AccountCell({ row, branchCashNames, onToggle }) {
  const branchNames = branchCashNames.get(row.id);
  // RTL: a closed group points to the reading direction (left).
  const Chevron = row.isOpen ? ChevronDown : ChevronLeft;

  return (
    <div className="flex items-start gap-1" style={{ paddingInlineStart: `${row.depth * INDENT_REM}rem` }}>
      {row.hasChildren ? (
        <button
          type="button"
          onClick={() => onToggle(row.id)}
          aria-label={row.isOpen ? `طي ${row.name}` : `توسيع ${row.name}`}
          title={row.isOpen ? "طي" : "توسيع"}
          aria-expanded={row.isOpen}
          className="mt-0.5 shrink-0 rounded text-slate-500 outline-none hover:bg-slate-100 hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <Chevron size={18} />
        </button>
      ) : (
        // Keeps a leaf's code under its parent's code.
        <span className="w-4.5 shrink-0" aria-hidden="true" />
      )}
      {/* max-w: an account with several badges wraps them (the table fits 1280px with the row actions). */}
      <div className="flex max-w-xs flex-wrap items-center gap-x-2 gap-y-1">
        <span dir="ltr" className="text-sm text-slate-500">
          {row.code}
        </span>
        <span className={row.isGroup ? "font-semibold text-slate-900" : "text-slate-900"}>{row.name}</span>
        {row.isGroup && <AccountBadge icon={Folder} label="رئيسي" />}
        {row.isCash && !row.isGroup && <AccountBadge icon={Wallet} label="خزنة / بنك" />}
        {row.systemKey && <AccountBadge icon={Lock} label="حساب نظام" />}
        {isVehicleCustody(row) && <AccountBadge icon={Truck} label="عهدة عربية" />}
        {branchNames && <AccountBadge icon={Store} label="خزنة فرع" title={branchNames.join("، ")} />}
        {/* Week 8 (decision 4): a bank = a child of 1102 with «خزنة / بنك» ticked; there is no banks screen. */}
        {row.id === BANKS_GROUP_ID && (
          <span className="basis-full text-xs text-slate-500">ضيف البنوك هنا: حساب فرعي تحته، وعلّم «خزنة / بنك»</span>
        )}
      </div>
    </div>
  );
}

// An icon button that stays visible when blocked: disabled + the reason as the tooltip.
function RowAction({ blockedTitle, title, ariaLabel, variant = "ghost", onClick, children }) {
  if (blockedTitle) {
    return (
      <span title={blockedTitle}>
        <Button variant={variant} size="icon" disabled aria-label={ariaLabel}>
          {children}
        </Button>
      </span>
    );
  }
  return (
    <Button variant={variant} size="icon" title={title} aria-label={ariaLabel} onClick={onClick}>
      {children}
    </Button>
  );
}

function AccountsTreeTable({ rows, branchCashNames, onToggle, canManage, onAddChild, onEdit, onDelete }) {
  const user = useSessionUser();
  const columns = [
    {
      key: "account",
      label: "الحساب",
      render: (row) => <AccountCell row={row} branchCashNames={branchCashNames} onToggle={onToggle} />,
    },
    { key: "type", label: "النوع", render: (row) => getLabel(ACCOUNT_TYPES, row.type) },
    {
      key: "balance",
      label: "الرصيد",
      render: (row) => <BalanceCell value={row.balance} party="account" accountType={row.type} />,
    },
  ];

  // كشف حساب · إضافة حساب فرعي · تعديل · السجل · حذف.
  function renderActions(account) {
    return (
      <>
        {/* Every account, groups too (a group's ledger = the lines of all its sub-accounts). */}
        <Button
          variant="ghost"
          size="icon"
          to={`/accounts/${account.id}/ledger`}
          title="كشف حساب"
          aria-label={`كشف حساب ${account.name}`}
        >
          <FileText size={16} />
        </Button>
        {canManage && (
          <>
            <RowAction
              blockedTitle={getAddChildBlock(account, branchCashNames)}
              title="إضافة حساب فرعي"
              ariaLabel={`إضافة حساب فرعي تحت ${account.name}`}
              onClick={() => onAddChild(account)}
            >
              <Plus size={16} />
            </RowAction>
            <RowAction title="تعديل" ariaLabel={`تعديل ${account.name}`} onClick={() => onEdit(account)}>
              <Pencil size={16} />
            </RowAction>
          </>
        )}
        <AuditLogButton entityType="Account" record={account} icon label={`السجل — ${account.name}`} />
        {canManage && (
          <RowAction
            variant="danger-ghost"
            blockedTitle={getDeleteBlock(account, branchCashNames)}
            title="حذف"
            ariaLabel={`حذف ${account.name}`}
            onClick={() => onDelete(account)}
          >
            <Trash2 size={16} />
          </RowAction>
        )}
      </>
    );
  }

  // No action left (no accounts.manage, ledger and audit refused) → no actions column.
  const hasActions = canManage || canOpenAnyPage(user, ["/accounts/x/ledger", "/audit-logs"]);

  return (
    <DataTable
      columns={columns}
      rows={rows}
      renderActions={hasActions ? renderActions : undefined}
    />
  );
}

export default AccountsTreeTable;
