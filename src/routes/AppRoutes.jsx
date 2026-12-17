// All routes of the app in one place.
// New pages go inside the PermissionRoute group (and get a link in the right group of components/layout/sidebarGroups.js NAV_GROUPS).
// Which permission each page needs: pagePermissions.js (a new page needs its rule there, else it is refused).
//
// A DATA router (createBrowserRouter + RouterProvider): needed by useBlocker (hooks/useUnsavedChanges), which
// protects full-page forms from losing typed data. The route tree is written with <Route> elements as before
// (createRoutesFromElements); the guards still check on every render (ProtectedRoute, PublicOnlyRoute,
// PermissionRoute). ProtectedRoute also reloads the user (GET /auth/me) once per full page load. A page that crashes while rendering shows RouteError (Arabic) instead of the router's own screen.
import { lazy } from "react";
import { Route, RouterProvider, createBrowserRouter, createRoutesFromElements } from "react-router-dom";
import MainLayout from "../components/layout/MainLayout";
import Home from "../pages/Home/Home";
import Login from "../pages/Login/Login";
import NotFound from "../pages/NotFound/NotFound";
import ProtectedRoute from "./ProtectedRoute";
import PublicOnlyRoute from "./PublicOnlyRoute";
import PermissionRoute from "./PermissionRoute";
import RouteError from "./RouteError";

// Code splitting: every page below is its own file in the build, downloaded the first time it opens (MainLayout
// shows LoadingState meanwhile; a link keeps the current page on screen until the new one is ready). The login page,
// the home page, NotFound, the layout and the guards stay in the main file. A new page is added the same way.
const Branches = lazy(() => import("../pages/Branches/Branches"));
const Backups = lazy(() => import("../pages/Backups/Backups"));
const CompanySettings = lazy(() => import("../pages/CompanySettings/CompanySettings"));
const Import = lazy(() => import("../pages/Import/Import"));
const ChartOfAccounts = lazy(() => import("../pages/ChartOfAccounts/ChartOfAccounts"));
const Categories = lazy(() => import("../pages/Categories/Categories"));
const Currencies = lazy(() => import("../pages/Currencies/Currencies"));
const Customers = lazy(() => import("../pages/Customers/Customers"));
const Employees = lazy(() => import("../pages/Employees/Employees"));
const Inventories = lazy(() => import("../pages/Inventories/Inventories"));
const ItemCard = lazy(() => import("../pages/ItemCard/ItemCard"));
const ItemUnits = lazy(() => import("../pages/ItemUnits/ItemUnits"));
const JournalEntries = lazy(() => import("../pages/JournalEntries/JournalEntries"));
const JournalEntryDetails = lazy(() => import("../pages/JournalEntries/JournalEntryDetails"));
const JournalEntryForm = lazy(() => import("../pages/JournalEntries/JournalEntryForm"));
const Vouchers = lazy(() => import("../pages/Vouchers/Vouchers"));
const VoucherDetails = lazy(() => import("../pages/Vouchers/VoucherDetails"));
const VoucherForm = lazy(() => import("../pages/Vouchers/VoucherForm"));
const CashTransfers = lazy(() => import("../pages/CashTransfers/CashTransfers"));
const CashTransferDetails = lazy(() => import("../pages/CashTransfers/CashTransferDetails"));
const CashTransferForm = lazy(() => import("../pages/CashTransfers/CashTransferForm"));
const ProductStock = lazy(() => import("../pages/ProductStock/ProductStock"));
const Products = lazy(() => import("../pages/Products/Products"));
const PurchaseInvoiceDetails = lazy(() => import("../pages/PurchaseInvoices/PurchaseInvoiceDetails"));
const PurchaseInvoiceForm = lazy(() => import("../pages/PurchaseInvoices/PurchaseInvoiceForm"));
const PurchaseInvoices = lazy(() => import("../pages/PurchaseInvoices/PurchaseInvoices"));
const PurchaseReturnDetails = lazy(() => import("../pages/PurchaseReturns/PurchaseReturnDetails"));
const PurchaseReturnForm = lazy(() => import("../pages/PurchaseReturns/PurchaseReturnForm"));
const PurchaseReturns = lazy(() => import("../pages/PurchaseReturns/PurchaseReturns"));
const PurchaseCosts = lazy(() => import("../pages/PurchaseCosts/PurchaseCosts"));
const PurchaseCostDetails = lazy(() => import("../pages/PurchaseCosts/PurchaseCostDetails"));
const PurchaseCostForm = lazy(() => import("../pages/PurchaseCosts/PurchaseCostForm"));
const PurchaseQuotationDetails = lazy(() => import("../pages/PurchaseQuotations/PurchaseQuotationDetails"));
const PurchaseQuotationForm = lazy(() => import("../pages/PurchaseQuotations/PurchaseQuotationForm"));
const PurchaseQuotations = lazy(() => import("../pages/PurchaseQuotations/PurchaseQuotations"));
const SalesInvoiceDetails = lazy(() => import("../pages/SalesInvoices/SalesInvoiceDetails"));
const SalesInvoiceForm = lazy(() => import("../pages/SalesInvoices/SalesInvoiceForm"));
const SalesInvoices = lazy(() => import("../pages/SalesInvoices/SalesInvoices"));
const SalesReturnDetails = lazy(() => import("../pages/SalesReturns/SalesReturnDetails"));
const SalesReturnForm = lazy(() => import("../pages/SalesReturns/SalesReturnForm"));
const SalesReturns = lazy(() => import("../pages/SalesReturns/SalesReturns"));
const StockTransferDetails = lazy(() => import("../pages/StockTransfers/StockTransferDetails"));
const StockTransferForm = lazy(() => import("../pages/StockTransfers/StockTransferForm"));
const StockTransfers = lazy(() => import("../pages/StockTransfers/StockTransfers"));
const SalesQuotationDetails = lazy(() => import("../pages/SalesQuotations/SalesQuotationDetails"));
const SalesQuotationForm = lazy(() => import("../pages/SalesQuotations/SalesQuotationForm"));
const SalesQuotations = lazy(() => import("../pages/SalesQuotations/SalesQuotations"));
const StockCountDetails = lazy(() => import("../pages/StockCounts/StockCountDetails"));
const StockCounts = lazy(() => import("../pages/StockCounts/StockCounts"));
const ScrapNotes = lazy(() => import("../pages/ScrapNotes/ScrapNotes"));
const ScrapNoteDetails = lazy(() => import("../pages/ScrapNotes/ScrapNoteDetails"));
const ScrapNoteForm = lazy(() => import("../pages/ScrapNotes/ScrapNoteForm"));
const MaintenanceOrders = lazy(() => import("../pages/MaintenanceOrders/MaintenanceOrders"));
const MaintenanceOrderDetails = lazy(() => import("../pages/MaintenanceOrders/MaintenanceOrderDetails"));
const MaintenanceOrderForm = lazy(() => import("../pages/MaintenanceOrders/MaintenanceOrderForm"));
const ServiceReports = lazy(() => import("../pages/ServiceReports/ServiceReports"));
const PurchaseCostsReport = lazy(() => import("../pages/PurchaseCostsReport/PurchaseCostsReport"));
const Statement = lazy(() => import("../pages/Statements/Statement"));
const TrialBalance = lazy(() => import("../pages/TrialBalance/TrialBalance"));
const IntegrityCheck = lazy(() => import("../pages/IntegrityCheck/IntegrityCheck"));
const StockMovements = lazy(() => import("../pages/StockMovements/StockMovements"));
const StockReports = lazy(() => import("../pages/StockReports/StockReports"));
const DailyReport = lazy(() => import("../pages/DailyReport/DailyReport"));
const TradeReport = lazy(() => import("../pages/TradeReports/TradeReport"));
const IncomeStatement = lazy(() => import("../pages/FinancialStatements/IncomeStatement"));
const BalanceSheet = lazy(() => import("../pages/FinancialStatements/BalanceSheet"));
const VatReport = lazy(() => import("../pages/VatReport/VatReport"));
const AgingReport = lazy(() => import("../pages/AgingReport/AgingReport"));
const Suppliers = lazy(() => import("../pages/Suppliers/Suppliers"));
const Users = lazy(() => import("../pages/Users/Users"));
const Roles = lazy(() => import("../pages/Roles/Roles"));
const AuditLogs = lazy(() => import("../pages/AuditLogs/AuditLogs"));
const Help = lazy(() => import("../pages/Help/Help"));
const Vehicles = lazy(() => import("../pages/Vehicles/Vehicles"));
const VehicleDetails = lazy(() => import("../pages/Vehicles/VehicleDetails"));
const VehicleExpenses = lazy(() => import("../pages/VehicleExpenses/VehicleExpenses"));
const VehicleExpenseDetails = lazy(() => import("../pages/VehicleExpenses/VehicleExpenseDetails"));
const VehicleExpenseForm = lazy(() => import("../pages/VehicleExpenses/VehicleExpenseForm"));
const VehicleDays = lazy(() => import("../pages/VehicleDays/VehicleDays"));
const VehicleDayDetails = lazy(() => import("../pages/VehicleDays/VehicleDayDetails"));
const FleetReports = lazy(() => import("../pages/FleetReports/FleetReports"));
// Week 11: الموارد البشرية (attendance, bonuses / penalties, advances).
const Attendance = lazy(() => import("../pages/Attendance/Attendance"));
const EmployeeAdjustments = lazy(() => import("../pages/EmployeeAdjustments/EmployeeAdjustments"));
const EmployeeAdvances = lazy(() => import("../pages/EmployeeAdvances/EmployeeAdvances"));
const EmployeeAdvanceDetails = lazy(() => import("../pages/EmployeeAdvances/EmployeeAdvanceDetails"));
const EmployeeAdvanceForm = lazy(() => import("../pages/EmployeeAdvances/EmployeeAdvanceForm"));
const Payrolls = lazy(() => import("../pages/Payrolls/Payrolls"));
const PayrollDetails = lazy(() => import("../pages/Payrolls/PayrollDetails"));

const router = createBrowserRouter(
  createRoutesFromElements(
    // Catches a crash anywhere (also the login page and the layout itself).
    <Route errorElement={<RouteError />}>
      {/* Public: already logged in → go home */}
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <Login />
          </PublicOnlyRoute>
        }
      />

      {/* Protected pages inside the main layout */}
      <Route
        element={
          <ProtectedRoute>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        {/* A page the user has no permission for shows "ليس لديك صلاحية" instead.
            A page that crashes shows RouteError inside the layout (Sidebar + Header stay). */}
        <Route element={<PermissionRoute />} errorElement={<RouteError />}>
          <Route index element={<Home />} />
          <Route path="branches" element={<Branches />} />
          <Route path="inventories" element={<Inventories />} />
          <Route path="categories" element={<Categories />} />
          <Route path="units" element={<ItemUnits />} />
          <Route path="currencies" element={<Currencies />} />
          <Route path="products" element={<Products />} />
          <Route path="stock" element={<ProductStock />} />
          <Route path="stock-movements" element={<StockMovements />} />
          <Route path="item-card" element={<ItemCard />} />
          {/* Document pages: list, new, details, edit (keys: new and edit never share their state). */}
          <Route path="purchase-quotations" element={<PurchaseQuotations />} />
          <Route path="purchase-quotations/new" element={<PurchaseQuotationForm key="new" />} />
          <Route path="purchase-quotations/:id" element={<PurchaseQuotationDetails />} />
          <Route path="purchase-quotations/:id/edit" element={<PurchaseQuotationForm key="edit" />} />
          <Route path="purchase-invoices" element={<PurchaseInvoices />} />
          <Route path="purchase-invoices/new" element={<PurchaseInvoiceForm key="new" />} />
          <Route path="purchase-invoices/:id" element={<PurchaseInvoiceDetails />} />
          <Route path="purchase-invoices/:id/edit" element={<PurchaseInvoiceForm key="edit" />} />
          <Route path="purchase-returns" element={<PurchaseReturns />} />
          <Route path="purchase-returns/new" element={<PurchaseReturnForm key="new" />} />
          <Route path="purchase-returns/:id" element={<PurchaseReturnDetails />} />
          <Route path="purchase-returns/:id/edit" element={<PurchaseReturnForm key="edit" />} />
          <Route path="purchase-costs" element={<PurchaseCosts />} />
          <Route path="purchase-costs/new" element={<PurchaseCostForm key="new" />} />
          <Route path="purchase-costs/:id" element={<PurchaseCostDetails />} />
          <Route path="purchase-costs/:id/edit" element={<PurchaseCostForm key="edit" />} />
          <Route path="sales-quotations" element={<SalesQuotations />} />
          <Route path="sales-quotations/new" element={<SalesQuotationForm key="new" />} />
          <Route path="sales-quotations/:id" element={<SalesQuotationDetails />} />
          <Route path="sales-quotations/:id/edit" element={<SalesQuotationForm key="edit" />} />
          <Route path="sales-invoices" element={<SalesInvoices />} />
          <Route path="sales-invoices/new" element={<SalesInvoiceForm key="new" />} />
          <Route path="sales-invoices/:id" element={<SalesInvoiceDetails />} />
          <Route path="sales-invoices/:id/edit" element={<SalesInvoiceForm key="edit" />} />
          <Route path="sales-returns" element={<SalesReturns />} />
          <Route path="sales-returns/new" element={<SalesReturnForm key="new" />} />
          <Route path="sales-returns/:id" element={<SalesReturnDetails />} />
          <Route path="sales-returns/:id/edit" element={<SalesReturnForm key="edit" />} />
          {/* Week 8: maintenance orders (أوامر الصيانة), a document page. */}
          <Route path="maintenance-orders" element={<MaintenanceOrders />} />
          <Route path="maintenance-orders/new" element={<MaintenanceOrderForm key="new" />} />
          <Route path="maintenance-orders/:id" element={<MaintenanceOrderDetails />} />
          <Route path="maintenance-orders/:id/edit" element={<MaintenanceOrderForm key="edit" />} />
          <Route path="stock-transfers" element={<StockTransfers />} />
          <Route path="stock-transfers/new" element={<StockTransferForm key="new" />} />
          <Route path="stock-transfers/:id" element={<StockTransferDetails />} />
          <Route path="stock-transfers/:id/edit" element={<StockTransferForm key="edit" />} />
          {/* Stock counts: the list (+ an "open" modal) and the count sheet only: no form pages. */}
          <Route path="stock-counts" element={<StockCounts />} />
          <Route path="stock-counts/:id" element={<StockCountDetails />} />
          {/* Week 8: scrap notes (أذون الهالك), the stock transfer shape. */}
          <Route path="scrap-notes" element={<ScrapNotes />} />
          <Route path="scrap-notes/new" element={<ScrapNoteForm key="new" />} />
          <Route path="scrap-notes/:id" element={<ScrapNoteDetails />} />
          <Route path="scrap-notes/:id/edit" element={<ScrapNoteForm key="edit" />} />
          {/* Week 4: accounting. */}
          <Route path="accounts" element={<ChartOfAccounts />} />
          <Route path="accounts/:id/ledger" element={<Statement key="account" kind="account" />} />
          <Route path="trial-balance" element={<TrialBalance />} />
          <Route path="integrity-check" element={<IntegrityCheck />} />
          {/* Week 6: reports. */}
          <Route path="reports/daily" element={<DailyReport />} />
          {/* Sales / purchases: ONE component, the kind from the route (keyed: switching resets). */}
          <Route path="reports/sales" element={<TradeReport key="sales" kind="sales" />} />
          <Route path="reports/purchases" element={<TradeReport key="purchases" kind="purchases" />} />
          <Route path="reports/stock" element={<StockReports />} />
          <Route path="reports/service" element={<ServiceReports />} />
          <Route path="reports/purchase-costs" element={<PurchaseCostsReport />} />
          {/* The accounting reports (reports.accounts, not branch-scoped). */}
          <Route path="reports/income-statement" element={<IncomeStatement />} />
          <Route path="reports/balance-sheet" element={<BalanceSheet />} />
          <Route path="reports/vat" element={<VatReport />} />
          <Route path="reports/aging" element={<AgingReport />} />
          <Route path="journal-entries" element={<JournalEntries />} />
          <Route path="journal-entries/new" element={<JournalEntryForm key="new" />} />
          <Route path="journal-entries/:id" element={<JournalEntryDetails />} />
          <Route path="journal-entries/:id/edit" element={<JournalEntryForm key="edit" />} />
          {/* Receipt / payment vouchers: ONE component per view, the type from the route (keyed: switching resets). */}
          <Route path="receipt-vouchers" element={<Vouchers key="RECEIPT" type="RECEIPT" />} />
          <Route path="receipt-vouchers/new" element={<VoucherForm key="new-RECEIPT" type="RECEIPT" />} />
          <Route path="receipt-vouchers/:id" element={<VoucherDetails key="RECEIPT" type="RECEIPT" />} />
          <Route path="receipt-vouchers/:id/edit" element={<VoucherForm key="edit-RECEIPT" type="RECEIPT" />} />
          <Route path="payment-vouchers" element={<Vouchers key="PAYMENT" type="PAYMENT" />} />
          <Route path="payment-vouchers/new" element={<VoucherForm key="new-PAYMENT" type="PAYMENT" />} />
          <Route path="payment-vouchers/:id" element={<VoucherDetails key="PAYMENT" type="PAYMENT" />} />
          <Route path="payment-vouchers/:id/edit" element={<VoucherForm key="edit-PAYMENT" type="PAYMENT" />} />
          {/* Week 8: cash transfers (تحويل النقدية), the voucher shape. */}
          <Route path="cash-transfers" element={<CashTransfers />} />
          <Route path="cash-transfers/new" element={<CashTransferForm key="new" />} />
          <Route path="cash-transfers/:id" element={<CashTransferDetails />} />
          <Route path="cash-transfers/:id/edit" element={<CashTransferForm key="edit" />} />
          {/* Week 7: the fleet. The vehicles: a list + a details page (add / edit in a modal); the expenses: a document. */}
          <Route path="vehicles" element={<Vehicles />} />
          <Route path="vehicles/:id" element={<VehicleDetails />} />
          <Route path="vehicle-expenses" element={<VehicleExpenses />} />
          <Route path="vehicle-expenses/new" element={<VehicleExpenseForm key="new" />} />
          <Route path="vehicle-expenses/:id" element={<VehicleExpenseDetails />} />
          <Route path="vehicle-expenses/:id/edit" element={<VehicleExpenseForm key="edit" />} />
          {/* The vehicle days: a list (open = a modal) + the day's page; the fleet reports: one page, 3 tabs. */}
          <Route path="vehicle-days" element={<VehicleDays />} />
          <Route path="vehicle-days/:id" element={<VehicleDayDetails />} />
          <Route path="reports/fleet" element={<FleetReports />} />
          {/* Week 11 HR: attendance (3 tabs) + bonuses / penalties (list + modal) + advances (a document) + the payroll
              (a list + its page; new / edit = a modal). */}
          <Route path="attendance" element={<Attendance />} />
          <Route path="employee-adjustments" element={<EmployeeAdjustments />} />
          <Route path="employee-advances" element={<EmployeeAdvances />} />
          <Route path="employee-advances/new" element={<EmployeeAdvanceForm key="new" />} />
          <Route path="employee-advances/:id" element={<EmployeeAdvanceDetails />} />
          <Route path="employee-advances/:id/edit" element={<EmployeeAdvanceForm key="edit" />} />
          <Route path="payrolls" element={<Payrolls />} />
          <Route path="payrolls/:id" element={<PayrollDetails />} />
          <Route path="customers" element={<Customers />} />
          <Route path="customers/:id/statement" element={<Statement key="customer" kind="customer" />} />
          <Route path="suppliers" element={<Suppliers />} />
          <Route path="suppliers/:id/statement" element={<Statement key="supplier" kind="supplier" />} />
          <Route path="employees" element={<Employees />} />
          <Route path="employees/:id/statement" element={<Statement key="employee" kind="employee" />} />
          <Route path="users" element={<Users />} />
          <Route path="roles" element={<Roles />} />
          <Route path="audit-logs" element={<AuditLogs />} />
          <Route path="settings" element={<CompanySettings />} />
          <Route path="import" element={<Import />} />
          <Route path="backups" element={<Backups />} />
          {/* دليل الاستخدام: every logged-in user (the Sidebar's bottom link). */}
          <Route path="help" element={<Help />} />
        </Route>
      </Route>

      {/* Unknown URLs: a normal page (not an error). */}
      <Route path="*" element={<NotFound />} />
    </Route>,
  ),
);

function AppRoutes() {
  return <RouterProvider router={router} />;
}

export default AppRoutes;
