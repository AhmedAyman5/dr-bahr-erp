// The Sidebar's links (NAV_GROUPS) + plain helpers (no React).
//
// ORDER = how often the page is used in a normal day, most used first: selling and buying, then the cash box
// (vouchers), the parties, the stock, the reports, the accounting books, then the pages set up once (البيانات
// الأساسية) and the administration. A new page goes into the group of its kind, placed by how often it is used.
//
// Each group has a stable `id`: the open / closed groups are saved by id (services/sidebarState.js), so never change
// an id (a title may change). The untitled "home" group is never collapsed. `icon` (prompt 103) = the group's own icon:
// the Sidebar's group header, and the page icon / card icons in its section color (utils/sectionColors.js).
// Only the links the user may open are shown (routes/pagePermissions.js: canOpenPage); empty groups are hidden.
import {
  ArrowLeftRight,
  ArrowRightLeft,
  Award,
  Banknote,
  BanknoteArrowDown,
  BanknoteArrowUp,
  BookOpenText,
  BookOpen,
  Boxes,
  BriefcaseBusiness,
  Building2,
  Calculator,
  CalendarCheck,
  CalendarDays,
  ChartColumn,
  ChartPie,
  ClipboardCheck,
  ClipboardList,
  Coins,
  Container,
  Database,
  DatabaseBackup,
  FileChartColumn,
  FileSpreadsheet,
  FileText,
  Forklift,
  Fuel,
  Gauge,
  HandCoins,
  History,
  Hourglass,
  House,
  IdCard,
  KeyRound,
  Landmark,
  ListTree,
  Package,
  PackageSearch,
  PackageX,
  Percent,
  ReceiptText,
  Route,
  Ruler,
  Scale,
  Settings,
  Shield,
  ShieldCheck,
  Ship,
  ShoppingBag,
  ShoppingCart,
  Tags,
  TrendingUp,
  Truck,
  Undo2,
  UserCog,
  UserRound,
  Users,
  Wallet,
  Warehouse,
  Wrench,
} from "lucide-react";
import { canOpenPage } from "../../routes/pagePermissions";
import { matchesAllWords } from "../../utils/search";

export const HOME_GROUP_ID = "home";

// A link is also active on its sub-pages (/sales-invoices/new, /:id, /:id/edit).
// `keywords` (optional): other words "ابحث عن صفحة" finds the link by, mostly the singular of a plural label
// ("فاتورة" is not inside "فواتير").
export const NAV_GROUPS = [
  {
    id: HOME_GROUP_ID,
    title: "",
    icon: House,
    items: [{ label: "الرئيسية", path: "/", icon: House }],
  },
  {
    id: "sales",
    title: "المبيعات",
    icon: ShoppingBag,
    items: [
      { label: "فواتير البيع", path: "/sales-invoices", icon: ReceiptText, keywords: "فاتورة بيع" },
      { label: "عروض أسعار البيع", path: "/sales-quotations", icon: FileText, keywords: "عرض سعر" },
      { label: "مرتجعات البيع", path: "/sales-returns", icon: Undo2 },
      { label: "أوامر الصيانة", path: "/maintenance-orders", icon: Wrench, keywords: "أمر صيانة ضمان جهاز" },
    ],
  },
  {
    id: "purchases",
    title: "المشتريات",
    icon: ShoppingCart,
    items: [
      { label: "فواتير الشراء", path: "/purchase-invoices", icon: ReceiptText, keywords: "فاتورة شراء" },
      { label: "عروض أسعار الشراء", path: "/purchase-quotations", icon: FileText, keywords: "عرض سعر" },
      { label: "مرتجعات الشراء", path: "/purchase-returns", icon: Undo2 },
      { label: "مصاريف الشراء", path: "/purchase-costs", icon: Ship, keywords: "شحن جمارك تخليص" },
    ],
  },
  {
    id: "cash",
    title: "الخزنة",
    icon: Wallet,
    items: [
      { label: "سندات القبض", path: "/receipt-vouchers", icon: BanknoteArrowDown },
      { label: "سندات الصرف", path: "/payment-vouchers", icon: BanknoteArrowUp },
      // Week 8: money between our own cash boxes and banks (إيداع / سحب).
      { label: "تحويل النقدية", path: "/cash-transfers", icon: ArrowRightLeft, keywords: "تحويل نقدية بنك إيداع سحب" },
    ],
  },
  {
    id: "parties",
    title: "العملاء والموردين",
    icon: Users,
    items: [
      { label: "العملاء", path: "/customers", icon: UserRound, keywords: "عميل" },
      { label: "الموردين", path: "/suppliers", icon: Truck },
    ],
  },
  {
    id: "stock",
    title: "المخزون",
    icon: Warehouse,
    items: [
      { label: "أرصدة المخزون", path: "/stock", icon: Boxes },
      { label: "كارت الصنف", path: "/item-card", icon: ClipboardList },
      { label: "الأصناف", path: "/products", icon: Package, keywords: "صنف" },
      { label: "التحويلات المخزنية", path: "/stock-transfers", icon: Forklift, keywords: "تحويل" },
      { label: "الجرد", path: "/stock-counts", icon: ClipboardCheck },
      // Week 8: goods that leave a warehouse for good (هالك / تالف).
      { label: "أذون الهالك", path: "/scrap-notes", icon: PackageX, keywords: "إذن هالك تالف كسر" },
      { label: "حركات المخزون", path: "/stock-movements", icon: ArrowLeftRight, keywords: "حركة" },
    ],
  },
  // Week 7: the vans, in the order of week7flow 11.1.
  {
    id: "fleet",
    title: "الأسطول",
    icon: Truck,
    items: [
      { label: "العربيات", path: "/vehicles", icon: Truck, keywords: "عربية عربيات سواق" },
      { label: "يوميات العربيات", path: "/vehicle-days", icon: Route, keywords: "يومية عربية تسوية عهدة سواق" },
      { label: "مصروفات العربيات", path: "/vehicle-expenses", icon: Fuel, keywords: "عربية مصروف بنزين صيانة" },
      {
        label: "تقارير الأسطول",
        path: "/reports/fleet",
        icon: Gauge,
        keywords: "تقرير عربية تكلفة تنبيهات سواقين مديونية",
      },
    ],
  },
  // Week 11: the employees' month (attendance, bonuses / penalties, advances, then the payroll that pays them).
  {
    id: "hr",
    title: "الموارد البشرية",
    icon: BriefcaseBusiness,
    items: [
      { label: "الحضور والانصراف", path: "/attendance", icon: CalendarCheck, keywords: "حضور غياب تأخير إضافي إجازة" },
      { label: "المكافآت والجزاءات", path: "/employee-adjustments", icon: Award, keywords: "مكافأة جزاء خصم" },
      { label: "سلف الموظفين", path: "/employee-advances", icon: HandCoins, keywords: "سلفة قسط موظف" },
      { label: "مسير الرواتب", path: "/payrolls", icon: Banknote, keywords: "مرتب مرتبات رواتب صرف مفردات" },
    ],
  },
  {
    id: "reports",
    title: "التقارير",
    icon: ChartColumn,
    items: [
      { label: "التقرير اليومي", path: "/reports/daily", icon: CalendarDays },
      { label: "تقرير المبيعات", path: "/reports/sales", icon: TrendingUp },
      { label: "تقرير المشتريات", path: "/reports/purchases", icon: ShoppingCart },
      { label: "تقارير المخزن", path: "/reports/stock", icon: PackageSearch },
      { label: "تقارير الهالك والصيانة", path: "/reports/service", icon: ChartPie, keywords: "نسبة الهالك تقرير الصيانة" },
      { label: "تقرير مصاريف الشراء", path: "/reports/purchase-costs", icon: Container, keywords: "شحن جمارك تخليص" },
      { label: "أعمار الديون", path: "/reports/aging", icon: Hourglass },
    ],
  },
  {
    id: "accounting",
    title: "الحسابات",
    icon: Calculator,
    items: [
      { label: "القيود اليومية", path: "/journal-entries", icon: BookOpenText, keywords: "قيد" },
      { label: "دليل الحسابات", path: "/accounts", icon: ListTree },
      { label: "ميزان المراجعة", path: "/trial-balance", icon: Scale },
      { label: "قائمة الدخل", path: "/reports/income-statement", icon: FileChartColumn },
      { label: "الميزانية", path: "/reports/balance-sheet", icon: Landmark },
      { label: "تقرير الضريبة", path: "/reports/vat", icon: Percent },
      { label: "فحص السلامة", path: "/integrity-check", icon: ShieldCheck },
    ],
  },
  {
    id: "setup",
    title: "البيانات الأساسية",
    icon: Database,
    items: [
      { label: "الفروع", path: "/branches", icon: Building2, keywords: "فرع" },
      { label: "المخازن", path: "/inventories", icon: Warehouse, keywords: "مخزن" },
      { label: "التصنيفات", path: "/categories", icon: Tags },
      { label: "الوحدات", path: "/units", icon: Ruler, keywords: "وحدة" },
      { label: "العملات", path: "/currencies", icon: Coins, keywords: "عملة" },
      { label: "الموظفين", path: "/employees", icon: IdCard },
    ],
  },
  {
    id: "admin",
    title: "الإدارة",
    icon: Shield,
    items: [
      { label: "المستخدمين", path: "/users", icon: UserCog },
      { label: "الأدوار والصلاحيات", path: "/roles", icon: KeyRound, keywords: "دور صلاحية" },
      { label: "إعدادات الشركة", path: "/settings", icon: Settings },
      { label: "الاستيراد من Excel", path: "/import", icon: FileSpreadsheet },
      { label: "النسخ الاحتياطي", path: "/backups", icon: DatabaseBackup, keywords: "نسخة" },
      { label: "سجل العمليات", path: "/audit-logs", icon: History },
    ],
  },
];

// The fixed link at the BOTTOM of the Sidebar, outside the groups (never collapsed, not in the search): every
// logged-in user may open it (routes/pagePermissions.js: "/help" needs no permission).
export const HELP_LINK = { label: "دليل الاستخدام", path: "/help", icon: BookOpen };

// Open when nothing is saved yet for the user (+ the group of the current page).
export const DEFAULT_OPEN_GROUPS = ["sales"];

// true for a path inside a link: the link itself or one of its sub-pages ("/" only itself).
export function isInside(pathname, itemPath) {
  if (itemPath === "/") return pathname === "/";
  return pathname === itemPath || pathname.startsWith(`${itemPath}/`);
}

// The Sidebar link that holds `pathname` (the longest link wins: a details / form page → its list's link) with its
// group id, or null.
//   linkOfPath("/sales-invoices/5/edit") → { groupId: "sales", item: { label: "فواتير البيع", path, icon } }
export function linkOfPath(pathname) {
  let found = null;
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (isInside(pathname, item.path) && (!found || item.path.length > found.item.path.length)) {
        found = { groupId: group.id, item };
      }
    }
  }
  return found;
}

// The id of the group whose link holds `pathname`, or null.
//   groupOfPath("/sales-returns/x1") → "sales" · groupOfPath("/accounts/acc-1101/ledger") → "accounting"
export function groupOfPath(pathname) {
  return linkOfPath(pathname)?.groupId ?? null;
}

// Only the ids of real groups (a saved list may hold old / unknown ids).
export function knownGroupIds(ids) {
  return ids.filter((id) => NAV_GROUPS.some((group) => group.id === id));
}

// The groups the user may see: each with only its allowed links (and matching `search`, when typed); empty groups
// left out. `search` uses matchesAllWords on the label + keywords (Arabic letter forms / diacritics ignored).
export function visibleGroups(user, search = "") {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => canOpenPage(user, item.path) && matchesAllWords(`${item.label} ${item.keywords ?? ""}`, search),
    ),
  })).filter((group) => group.items.length > 0);
}
