import {
  BarChart3,
  CalendarDays,
  Car,
  LayoutDashboard,
  Settings,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Short description used as the page subtitle. */
  description: string;
};

export const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, description: "Live view of the business" },
    ],
  },
  {
    label: "Operations",
    items: [
      { label: "Bookings", href: "/dashboard/bookings", icon: CalendarDays, description: "Rentals, returns and payments" },
      { label: "Fleet", href: "/dashboard/cars", icon: Car, description: "Vehicles, utilisation and costs" },
      { label: "Customers", href: "/dashboard/customers", icon: Users, description: "Renters and their history" },
    ],
  },
  {
    label: "Management",
    items: [
      { label: "Staff", href: "/dashboard/staff", icon: UserCog, description: "Team, roles and payroll" },
      { label: "Reports", href: "/dashboard/reports", icon: BarChart3, description: "Financial performance" },
    ],
  },
];

export const settingsItem: NavItem = {
  label: "Settings",
  href: "/dashboard/settings",
  icon: Settings,
  description: "Appearance, offline data and account",
};

export const allNavItems = [...navGroups.flatMap((g) => g.items), settingsItem];

export function isActivePath(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function currentNavItem(pathname: string) {
  return [...allNavItems].reverse().find((i) => isActivePath(pathname, i.href)) ?? allNavItems[0];
}
