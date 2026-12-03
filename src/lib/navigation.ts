export interface NavItem {
  title: string;
  href: string;
  icon:
    | "layout-dashboard"
    | "shopping-cart"
    | "users"
    | "book-open"
    | "wallet"
    | "warehouse"
    | "package-plus"
    | "truck"
    | "receipt"
    | "bar-chart-3"
    | "settings";
  description: string;
}

export const SIDEBAR_NAV_ITEMS: NavItem[] = [
  {
    title: "Dashboard",
    href: "/",
    icon: "layout-dashboard",
    description: "Daily overview, stock & balances",
  },
  {
    title: "Sales",
    href: "/sales",
    icon: "shopping-cart",
    description: "Create sales & view invoices",
  },
  {
    title: "Customers",
    href: "/customers",
    icon: "users",
    description: "Wholesale & retail buyers",
  },
  {
    title: "Customer Khata",
    href: "/khata",
    icon: "book-open",
    description: "Customer ledger & running balance",
  },
  {
    title: "Payments",
    href: "/payments",
    icon: "wallet",
    description: "Record & track customer payments",
  },
  {
    title: "Inventory / Stock",
    href: "/inventory",
    icon: "warehouse",
    description: "Marka stock (Boriyan & KG)",
  },
  {
    title: "Purchases",
    href: "/purchases",
    icon: "package-plus",
    description: "Stock purchases from suppliers",
  },
  {
    title: "Suppliers",
    href: "/suppliers",
    icon: "truck",
    description: "Dealers, payables & supplier khata",
  },
  {
    title: "Expenses",
    href: "/expenses",
    icon: "receipt",
    description: "Transport, labour & shop expenses",
  },
  {
    title: "Reports",
    href: "/reports",
    icon: "bar-chart-3",
    description: "Weekly sales, P&L & CSV exports",
  },
  {
    title: "Settings",
    href: "/settings",
    icon: "settings",
    description: "Business profile, Markas & categories",
  },
];
