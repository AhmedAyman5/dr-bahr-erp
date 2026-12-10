// The table of a voucher list (سندات القبض / سندات الصرف): 6 columns + the row actions, secondary info stacked
// under the main value (StackedCell). rows = one page of vouchers (usePaginatedData's items).
// Actions: عرض · تعديل (DRAFT only) · حذف (DRAFT only, the page asks first) — disabled with the reason otherwise.
import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import DocumentRowActions from "../../../components/documents/DocumentRowActions";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import PageLink from "../../../components/ui/PageLink";
import StackedCell from "../../../components/ui/StackedCell";
import StatusBadge from "../../../components/ui/StatusBadge";
import { formatDay, formatMoney } from "../../../utils/format";
import { DOCUMENT_STATUSES, VOUCHER_PARTY_TYPES, getLabel } from "../../../utils/labels";
import { getVoucherParty } from "../voucherTypes";

// The party's name; an employee's (Week 7) opens his statement (plain text without reports.accounts / reports.fleet).
function PartyName({ row }) {
  const name = getVoucherParty(row)?.name ?? "-";
  if (row.partyType !== "EMPLOYEE" || !row.employeeId) return name;
  return (
    <PageLink to={`/employees/${row.employeeId}/statement`} title="كشف حساب">
      {name}
    </PageLink>
  );
}

// The party's second line: "عميل" / "مورد" / "حساب 5201".
function partySub(row) {
  if (row.partyType === "ACCOUNT") return row.account ? `حساب ${row.account.code}` : "حساب";
  return getLabel(VOUCHER_PARTY_TYPES, row.partyType);
}

function getColumns(config) {
  return [
    {
      key: "code",
      label: "رقم السند",
      render: (row) => (
        <Link to={`${config.basePath}/${row.id}`} dir="ltr" className="whitespace-nowrap font-medium text-primary hover:underline">
          {row.code}
        </Link>
      ),
    },
    {
      key: "voucherDate",
      label: "التاريخ",
      render: (row) => <span className="whitespace-nowrap">{formatDay(row.voucherDate)}</span>,
    },
    {
      key: "party",
      label: "الطرف",
      render: (row) => (
        <StackedCell
          main={
            <span className="block max-w-56 whitespace-normal">
              <PartyName row={row} />
            </span>
          }
          sub={partySub(row)}
        />
      ),
    },
    {
      key: "cash",
      label: "الخزنة / البنك",
      render: (row) => <StackedCell main={row.cashAccount?.name ?? "-"} sub={row.branch?.name} />,
    },
    {
      key: "amount",
      label: "المبلغ",
      render: (row) => (
        <span dir="ltr" className="whitespace-nowrap font-semibold">
          {formatMoney(row.amount)}
        </span>
      ),
    },
    { key: "status", label: "الحالة", render: (row) => <StatusBadge status={row.status} /> },
  ];
}

// onDelete(row) → the page asks (ConfirmDialog) and deletes.
function VouchersTable({ config, rows, onDelete }) {
  function renderActions(row) {
    const isDraft = row.status === "DRAFT";
    const blockedTitle = `لا يمكن تعديل سند حالته «${getLabel(DOCUMENT_STATUSES, row.status)}»`;
    return (
      <>
        <DocumentRowActions basePath={config.basePath} row={row} canEdit={isDraft} blockedTitle={blockedTitle} />
        {isDraft ? (
          <Button variant="danger-ghost" size="icon" title="حذف" aria-label={`حذف ${row.code}`} onClick={() => onDelete(row)}>
            <Trash2 size={16} />
          </Button>
        ) : (
          // A disabled button shows no tooltip in every browser: the title sits on a wrapper.
          <span title={`لا يمكن حذف سند حالته «${getLabel(DOCUMENT_STATUSES, row.status)}»`}>
            <Button variant="danger-ghost" size="icon" disabled aria-label={`حذف ${row.code}`}>
              <Trash2 size={16} />
            </Button>
          </span>
        )}
      </>
    );
  }

  return <DataTable columns={getColumns(config)} rows={rows} renderActions={renderActions} />;
}

export default VouchersTable;
