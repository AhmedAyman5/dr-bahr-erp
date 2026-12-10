// The table of a trade report (dense, fits 1280 with the sidebar open in the widest case: sales, by product, with
// cost): the group (+ code) · المستندات · الكمية (product / category only) · المبيعات | المشتريات (+ مرتجعات) ·
// الصافي · الضريبة (+ بالضريبة) · 🔒 التكلفة · 🔒 مجمل الربح (+ نسبة الربح). Rows in the server's order + a last
// "الإجمالي" row (data.totals). costShown = false → the two cost columns are NOT rendered.
// Links: a customer / supplier name → its statement (PageLink: plain text when refused); a month → its days
// (onOpenMonth(month): groupBy "day" + that month's dates).
import AmountCell from "../../../components/ui/AmountCell";
import DataTable from "../../../components/ui/DataTable";
import PageLink from "../../../components/ui/PageLink";
import StackedCell from "../../../components/ui/StackedCell";
import { formatCount, formatMoney, formatQuantity } from "../../../utils/format";
import { GROUP_BY_LABELS } from "../tradeReportKinds";
import { buildRows, groupName, hasQuantity, monthLabel } from "../tradeReportRows";

const QUANTITY_LABEL = (
  <>
    <span className="block">الكمية</span>
    <span className="block text-xs font-normal">(بالوحدة الأساسية)</span>
  </>
);

const LINK_BUTTON_CLASSES =
  "rounded text-start font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40";

function money(value) {
  return <span dir="ltr">{formatMoney(value)}</span>;
}

// "0.00" (or 0) → no second line.
function isZero(value) {
  return Number(value) === 0;
}

function TradeReportTable({ kind, data, groupBy, costShown, onOpenMonth }) {
  function renderName(row) {
    const name = groupName(row, groupBy);
    if (row.style === "total") return <span className="font-bold">{name}</span>;
    if (groupBy === "month") {
      return (
        <button
          type="button"
          className={LINK_BUTTON_CLASSES}
          title={`عرض أيام ${monthLabel(row.key)}`}
          onClick={() => onOpenMonth(row.key)}
        >
          {name}
        </button>
      );
    }
    if (groupBy === kind.party.groupBy) {
      return <PageLink to={kind.party.statementPath(row.key)}>{name}</PageLink>;
    }
    return <span className="block max-w-56 whitespace-normal">{name}</span>;
  }

  const columns = [
    {
      key: "group",
      label: GROUP_BY_LABELS[groupBy],
      render: (row) => (
        <StackedCell main={renderName(row)} sub={row.code ? <span dir="ltr">{row.code}</span> : null} />
      ),
    },
    {
      key: "documents",
      label: "المستندات",
      render: (row) => (
        <StackedCell
          main={<span className="whitespace-nowrap">{formatCount(row.invoicesCount, "فاتورة", "فواتير")}</span>}
          sub={row.returnsCount > 0 ? <span className="whitespace-nowrap">{formatCount(row.returnsCount, "مرتجع", "مرتجعات")}</span> : null}
        />
      ),
    },
  ];
  if (hasQuantity(groupBy)) {
    columns.push({
      key: "quantity",
      label: QUANTITY_LABEL,
      render: (row) => (row.style === "total" ? null : <span dir="ltr">{formatQuantity(row.quantity)}</span>),
    });
  }
  columns.push(
    {
      key: "amount",
      label: kind.amountLabel,
      render: (row) => (
        <StackedCell
          main={<AmountCell value={row[kind.amountKey]} total={row.style === "total"} />}
          sub={isZero(row.returnsAmount) ? null : <span className="whitespace-nowrap">مرتجعات: {money(row.returnsAmount)}</span>}
        />
      ),
    },
    {
      key: "net",
      label: "الصافي (قبل الضريبة)",
      render: (row) => (
        <span className="font-semibold">
          <AmountCell value={row[kind.netKey]} total={row.style === "total"} />
        </span>
      ),
    },
    {
      key: "tax",
      label: "الضريبة",
      render: (row) => (
        <StackedCell
          main={<AmountCell value={row.taxValue} total={row.style === "total"} />}
          sub={<span className="whitespace-nowrap">بالضريبة: {money(row.totalWithTax)}</span>}
        />
      ),
    },
  );
  if (costShown) {
    columns.push(
      {
        key: "cost",
        label: "التكلفة",
        render: (row) => <AmountCell value={row.totalCost} total={row.style === "total"} />,
      },
      {
        key: "profit",
        label: "مجمل الربح",
        render: (row) => (
          <StackedCell
            main={
              <span className={Number(row.grossProfit) < 0 ? "text-red-700" : "text-green-700"}>
                <AmountCell value={row.grossProfit} total={row.style === "total"} />
              </span>
            }
            sub={
              <span className="whitespace-nowrap">
                نسبة الربح <span dir="ltr">{row.grossMargin}%</span>
              </span>
            }
          />
        ),
      },
    );
  }

  return (
    <DataTable
      columns={columns}
      rows={buildRows(data)}
      rowKey="key"
      dense
      rowClassName={(row) => (row.style === "total" ? "bg-slate-50 font-semibold" : "")}
    />
  );
}

export default TradeReportTable;
