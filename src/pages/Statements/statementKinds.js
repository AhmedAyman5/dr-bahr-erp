// The three statement screens (كشف حساب عميل / مورد / حساب) are ONE component: everything that differs lives here.
// The routes pass kind="customer" | "supplier" | "account"; the page reads getStatementKind(kind).
// Docs: ../backend/doc/week4/statements.txt — the 3 answers have the same shape, only the record key differs
// (data.customer / data.supplier / data.account) and the ledger has one more filter (branchId).
export const STATEMENT_KINDS = {
  customer: {
    kind: "customer",
    // GET <apiPath>/:id/<apiAction>
    apiPath: "/customer",
    apiAction: "statement",
    title: "كشف حساب عميل",
    back: { to: "/customers", label: "العملاء" },
    // The key of the record in the answer (data.customer).
    recordKey: "customer",
    // The record's word in "… غير موجود أو محذوف".
    recordLabel: "العميل",
    party: "customer",
    hasBranchFilter: false,
  },
  supplier: {
    kind: "supplier",
    apiPath: "/supplier",
    apiAction: "statement",
    title: "كشف حساب مورد",
    back: { to: "/suppliers", label: "الموردين" },
    recordKey: "supplier",
    recordLabel: "المورد",
    party: "supplier",
    hasBranchFilter: false,
  },
  account: {
    kind: "account",
    apiPath: "/accounts",
    apiAction: "ledger",
    title: "كشف حساب",
    back: { to: "/accounts", label: "دليل الحسابات" },
    recordKey: "account",
    recordLabel: "الحساب",
    // + accountType = data.account.type (the balance side depends on the account's type).
    party: "account",
    hasBranchFilter: true,
  },
};

export function getStatementKind(kind) {
  return STATEMENT_KINDS[kind];
}

// The props of every BalanceCell of one statement: <BalanceCell value={…} {...getBalanceProps(config, record)} />
export function getBalanceProps(config, record) {
  return config.party === "account" ? { party: "account", accountType: record?.type } : { party: config.party };
}
