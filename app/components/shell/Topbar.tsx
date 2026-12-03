"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSelector } from "react-redux";
import {
  Bell,
  CalendarClock,
  ChevronDown,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Settings,
  ShieldAlert,
  Sun,
  TimerOff,
} from "lucide-react";
import Popover from "./Popover";
import ConnectionStatus from "./ConnectionStatus";
import { currentNavItem } from "./nav";
import { Avatar } from "../ui/Controls";
import { useLiveOverview } from "@/app/lib/live";
import { useTheme, type ThemePreference } from "@/app/lib/theme";
import { formatDate } from "@/app/lib/format";
import type { RootState } from "@/app/lib/store/store";
import { useSignOut } from "./useSignOut";

function ThemeMenu() {
  const { preference, isDark, setPreference } = useTheme();
  const options: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ];
  return (
    <Popover
      label="Theme"
      width="w-44"
      trigger={({ toggle, open }) => (
        <button type="button" onClick={toggle} aria-expanded={open} className="btn-icon" aria-label="Change theme" title="Theme">
          {isDark ? <Moon className="size-[18px]" /> : <Sun className="size-[18px]" />}
        </button>
      )}
    >
      {(close) => (
        <div className="p-1.5" role="menu">
          {options.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="menuitemradio"
              aria-checked={preference === value}
              onClick={() => {
                setPreference(value);
                close();
              }}
              className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors ${
                preference === value ? "bg-primary-soft text-primary-text" : "text-foreground hover:bg-surface-muted"
              }`}
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </button>
          ))}
        </div>
      )}
    </Popover>
  );
}

function AlertsMenu() {
  const { data } = useLiveOverview();
  const alerts = data?.alerts;
  const count = data
    ? data.bookings.overdue + data.bookings.returns_today + (alerts?.insurance_expiring.length ?? 0) + (alerts?.insurance_expired_count ?? 0)
    : 0;

  const rows = [
    ...(alerts?.overdue ?? []).map((b) => ({
      key: `o-${b.id}`,
      icon: TimerOff,
      tone: "text-danger-text bg-danger-soft",
      title: `${b.car} is ${b.days_overdue} day${b.days_overdue === 1 ? "" : "s"} overdue`,
      sub: `${b.customer} · due ${formatDate(b.end_date)}`,
      href: "/dashboard/bookings",
    })),
    ...(alerts?.returns_today ?? []).map((b) => ({
      key: `r-${b.id}`,
      icon: CalendarClock,
      tone: "text-warning-text bg-warning-soft",
      title: `${b.car} due back today`,
      sub: b.customer,
      href: "/dashboard/bookings",
    })),
    ...(alerts?.insurance_expiring ?? []).map((p) => ({
      key: `i-${p.id}`,
      icon: ShieldAlert,
      tone: "text-warning-text bg-warning-soft",
      title: `Insurance expires in ${p.days_left} day${p.days_left === 1 ? "" : "s"}`,
      sub: `${p.car} · ${p.license_plate}`,
      href: `/dashboard/cars/${p.car_id}`,
    })),
  ];

  return (
    <Popover
      label="Alerts"
      width="w-80"
      trigger={({ toggle, open }) => (
        <button type="button" onClick={toggle} aria-expanded={open} className="btn-icon relative" aria-label={`Alerts (${count})`} title="Alerts">
          <Bell className="size-[18px]" />
          {count > 0 && (
            <span className="tabular absolute top-1 right-1 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] leading-4 font-semibold text-white">
              {count > 9 ? "9+" : count}
            </span>
          )}
        </button>
      )}
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <p className="text-sm font-semibold text-foreground">Needs attention</p>
            <span className="text-xs text-muted">{count} item{count === 1 ? "" : "s"}</span>
          </div>
          {rows.length ? (
            <ul className="max-h-80 overflow-y-auto p-1.5">
              {rows.map(({ key, icon: Icon, tone, title, sub, href }) => (
                <li key={key}>
                  <Link href={href} onClick={close} className="flex items-start gap-3 rounded-lg px-2.5 py-2 hover:bg-surface-muted">
                    <span className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full ${tone}`}>
                      <Icon className="size-3.5" aria-hidden />
                    </span>
                    <span className="min-w-0 text-sm">
                      <span className="block font-medium text-foreground">{title}</span>
                      <span className="block truncate text-xs text-muted">{sub}</span>
                    </span>
                  </Link>
                </li>
              ))}
              {(alerts?.insurance_expired_count ?? 0) > 0 && (
                <li className="px-2.5 py-2 text-xs text-danger-text">
                  {alerts!.insurance_expired_count} car(s) have expired insurance.
                </li>
              )}
            </ul>
          ) : (
            <p className="px-4 py-8 text-center text-sm text-muted">You&apos;re all caught up.</p>
          )}
        </div>
      )}
    </Popover>
  );
}

function UserMenu() {
  const { first_name, last_name, email } = useSelector((s: RootState) => s.auth);
  const name = [first_name, last_name].filter(Boolean).join(" ") || "Account";
  const signOut = useSignOut();
  return (
    <Popover
      label="Account"
      width="w-64"
      trigger={({ toggle, open }) => (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          className="flex items-center gap-2 rounded-lg py-1 pr-1.5 pl-1 transition-colors hover:bg-surface-muted"
          aria-label="Account menu"
        >
          <Avatar name={name} size="sm" />
          <span className="hidden max-w-36 truncate text-sm font-medium text-foreground md:block">{name}</span>
          <ChevronDown className="hidden size-4 text-muted md:block" aria-hidden />
        </button>
      )}
    >
      {(close) => (
        <div>
          <div className="flex items-center gap-3 border-b border-border px-4 py-3">
            <Avatar name={name} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{name}</p>
              <p className="truncate text-xs text-muted">{email || "Chief Executive"}</p>
            </div>
          </div>
          <div className="p-1.5">
            <Link href="/dashboard/settings" onClick={close} className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-foreground hover:bg-surface-muted">
              <Settings className="size-4 text-muted" aria-hidden />
              Settings
            </Link>
            <button
              type="button"
              onClick={() => {
                close();
                void signOut();
              }}
              className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-danger-text hover:bg-danger-soft"
            >
              <LogOut className="size-4" aria-hidden />
              Sign out
            </button>
          </div>
        </div>
      )}
    </Popover>
  );
}

export default function Topbar({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  const pathname = usePathname() ?? "/dashboard";
  const page = currentNavItem(pathname);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button type="button" onClick={onOpenMobileNav} className="btn-icon -ml-1.5 lg:hidden" aria-label="Open navigation">
          <Menu className="size-5" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{page.label}</p>
          <p className="hidden truncate text-xs text-muted sm:block">{page.description}</p>
        </div>
        <div className="flex items-center gap-1 sm:gap-1.5">
          <ConnectionStatus />
          <AlertsMenu />
          <ThemeMenu />
          <div className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
