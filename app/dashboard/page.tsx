"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  Banknote,
  CalendarCheck,
  CalendarClock,
  CarFront,
  Gauge,
  KeyRound,
  Phone,
  PlusCircle,
  RefreshCw,
  ShieldAlert,
  TimerOff,
  Wallet,
} from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import StatCard from "../components/ui/StatCard";
import Panel from "../components/ui/Panel";
import EmptyState from "../components/ui/EmptyState";
import { StatusBadge } from "../components/ui/Badge";
import { Skeleton } from "../components/ui/Controls";
import apiService from "../utils/APIPaths";
import type { DashboardData } from "../lib/store/types/dashboard";
import type { RootState } from "../lib/store/store";
import { useLiveOverview, refreshLive, useNow, useOnDataSynced, type LiveBookingRow } from "../lib/live";
import { useChartColors } from "../lib/charts";
import {
  formatDate,
  formatMoney,
  formatMoneyCompact,
  formatNumber,
  percentChange,
  timeAgo,
  titleCase,
} from "../lib/format";

type Trends = Pick<DashboardData, "trends" | "dailyBookings" | "topCars" | "carDistribution">;

const FLEET_SEGMENTS: { key: string; label: string; color: string }[] = [
  { key: "available", label: "Available", color: "#12b76a" },
  { key: "rented", label: "On rent", color: "#2563eb" },
  { key: "extended_booking", label: "Extended", color: "#7a5af8" },
  { key: "reserved", label: "Reserved", color: "#0ba5ec" },
  { key: "maintenance", label: "Maintenance", color: "#f79009" },
  { key: "retired", label: "Retired", color: "#98a2b3" },
];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function LiveIndicator({ fetchedAt, fromCache, loading }: { fetchedAt: number | null; fromCache: boolean; loading: boolean }) {
  useNow(5_000);
  if (!fetchedAt) return <span>Loading live figures…</span>;
  return (
    <span className="inline-flex items-center gap-2">
      <span className="relative flex size-2">
        {!fromCache && <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />}
        <span className={`relative inline-flex size-2 rounded-full ${fromCache ? "bg-warning" : "bg-success"}`} />
      </span>
      {fromCache ? `Offline copy from ${timeAgo(fetchedAt)}` : `Live · updated ${timeAgo(fetchedAt)}`}
      {loading && <RefreshCw className="size-3 animate-spin" aria-label="Refreshing" />}
    </span>
  );
}

function TodayTile({
  label,
  value,
  icon: Icon,
  tone,
  href,
}: {
  label: string;
  value: number | undefined;
  icon: typeof CalendarCheck;
  tone: "primary" | "warning" | "danger" | "success";
  href: string;
}) {
  const tones = {
    primary: "bg-primary-soft text-primary-text",
    warning: "bg-warning-soft text-warning-text",
    danger: "bg-danger-soft text-danger-text",
    success: "bg-success-soft text-success-text",
  };
  const highlight = tone === "danger" && (value ?? 0) > 0;
  return (
    <Link
      href={href}
      className={`flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-surface-muted ${
        highlight ? "border-danger/40 bg-danger-soft/40" : "border-border"
      }`}
    >
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${tones[tone]}`}>
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="tabular block text-xl font-semibold text-foreground">{value ?? "–"}</span>
        <span className="block truncate text-xs text-muted">{label}</span>
      </span>
    </Link>
  );
}

function AttentionRow({ row, kind }: { row: LiveBookingRow; kind: "overdue" | "return" | "pickup" }) {
  const meta =
    kind === "overdue"
      ? { text: `${row.days_overdue}d overdue`, cls: "text-danger-text" }
      : kind === "return"
        ? { text: "Due back today", cls: "text-warning-text" }
        : { text: "Pickup today", cls: "text-primary-text" };
  return (
    <li className="flex items-center gap-3 px-4 py-3 sm:px-5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">
          {row.car} <span className="font-normal text-muted">· {row.license_plate}</span>
        </p>
        <p className="truncate text-xs text-muted">
          {row.customer} · {formatDate(row.start_date, { day: "numeric", month: "short" })} – {formatDate(row.end_date, { day: "numeric", month: "short" })}
        </p>
      </div>
      <span className={`shrink-0 text-xs font-medium ${meta.cls}`}>{meta.text}</span>
      {row.customer_phone && (
        <a href={`tel:${row.customer_phone}`} className="btn-icon size-8" aria-label={`Call ${row.customer}`} title={`Call ${row.customer_phone}`}>
          <Phone className="size-4" />
        </a>
      )}
    </li>
  );
}

export default function DashboardPage() {
  const { first_name } = useSelector((s: RootState) => s.auth);
  const live = useLiveOverview();
  const colors = useChartColors();
  const [trends, setTrends] = useState<Trends | null>(null);
  const [trendsError, setTrendsError] = useState(false);

  const loadTrends = useCallback(async () => {
    try {
      setTrends(await apiService.fetchDashboardTrends());
      setTrendsError(false);
    } catch {
      setTrendsError(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch on mount; state is set after the request resolves
    void loadTrends();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadTrends();
    }, 5 * 60_000);
    return () => window.clearInterval(id);
  }, [loadTrends]);
  useOnDataSynced(loadTrends);

  const d = live.data;
  const loading = !d && live.loading;
  const revenueDelta = d ? percentChange(d.revenue.month_to_date, d.revenue.previous_period) : null;
  const bookingsDelta = d ? percentChange(d.bookings.month_to_date, d.bookings.previous_period) : null;

  const fleetSegments = d
    ? FLEET_SEGMENTS.map((s) => ({ ...s, value: d.fleet.by_status[s.key] ?? 0 })).filter((s) => s.value > 0)
    : [];
  const fleetTotal = fleetSegments.reduce((sum, s) => sum + s.value, 0);
  const attention = d
    ? [
        ...d.alerts.overdue.map((r) => ({ r, k: "overdue" as const })),
        ...d.alerts.returns_today.map((r) => ({ r, k: "return" as const })),
        ...d.alerts.pickups_today.map((r) => ({ r, k: "pickup" as const })),
      ]
    : [];
  const topRevenue = Math.max(1, ...(trends?.topCars ?? []).map((c) => c.revenue));
  const tooltipStyle = colors.tooltip;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${greeting()}${first_name ? `, ${first_name}` : ""}`}
        description={`Here's how YOS Car Rentals is doing today, ${formatDate(new Date(), { weekday: "long", day: "numeric", month: "long" })}.`}
        meta={<LiveIndicator fetchedAt={live.fetchedAt} fromCache={live.fromCache} loading={live.loading} />}
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                void refreshLive();
                void loadTrends();
              }}
              disabled={live.loading}
            >
              <RefreshCw className={`size-4 ${live.loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <Link href="/dashboard/reports" className="btn btn-primary">
              Financial reports
              <ArrowRight className="size-4" />
            </Link>
          </>
        }
      />

      {live.error && !d && (
        <div className="card flex flex-col gap-3 border-warning/40 bg-warning-soft p-4 text-sm text-warning-text sm:flex-row sm:items-center sm:justify-between">
          <p>{live.error}</p>
          {live.unauthorized ? (
            <Link href="/auth/login" className="btn btn-secondary btn-sm">
              Sign in
            </Link>
          ) : (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => refreshLive()}>
              Try again
            </button>
          )}
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Cash received this month"
          value={d ? formatMoney(d.revenue.month_to_date) : "–"}
          icon={Banknote}
          tone="success"
          delta={revenueDelta}
          deltaLabel="vs same days last month"
          hint={d ? `Today ${formatMoney(d.revenue.today)}` : undefined}
          loading={loading}
          href="/dashboard/reports"
        />
        <StatCard
          label="Fleet utilisation"
          value={d ? `${d.fleet.utilisation.toFixed(0)}%` : "–"}
          icon={Gauge}
          tone="primary"
          hint={d ? `${d.fleet.on_rent} of ${d.fleet.total} cars on rent` : undefined}
          loading={loading}
          href="/dashboard/cars"
        />
        <StatCard
          label="Active rentals"
          value={d ? formatNumber(d.bookings.active_rentals) : "–"}
          icon={KeyRound}
          tone="info"
          delta={bookingsDelta}
          deltaLabel="bookings vs last month"
          hint={d ? `${d.people.drivers_on_duty} driver${d.people.drivers_on_duty === 1 ? "" : "s"} on duty` : undefined}
          loading={loading}
          href="/dashboard/bookings"
        />
        <StatCard
          label="Outstanding balances"
          value={d ? formatMoney(d.revenue.outstanding) : "–"}
          icon={Wallet}
          tone="warning"
          hint={d ? `${d.revenue.outstanding_count} booking${d.revenue.outstanding_count === 1 ? "" : "s"} not fully paid` : undefined}
          loading={loading}
          href="/dashboard/bookings"
        />
      </div>

      {/* Today */}
      <Panel title="Today's operations" description="What the transport manager is handling right now">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <TodayTile label="Pickups today" value={d?.bookings.pickups_today} icon={CalendarCheck} tone="primary" href="/dashboard/bookings" />
          <TodayTile label="Returns due today" value={d?.bookings.returns_today} icon={CalendarClock} tone="warning" href="/dashboard/bookings" />
          <TodayTile label="Overdue returns" value={d?.bookings.overdue} icon={TimerOff} tone="danger" href="/dashboard/bookings" />
          <TodayTile label="New bookings today" value={d?.bookings.created_today} icon={PlusCircle} tone="success" href="/dashboard/bookings" />
        </div>
      </Panel>

      {/* Revenue trend + fleet status */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel
          className="xl:col-span-2"
          title="Revenue trend"
          description="Revenue earned (excl. VAT/levies) over the last 12 months"
          actions={
            trends?.trends?.length ? (
              <span className="text-xs text-muted">
                {formatMoney(trends.trends.reduce((s, t) => s + t.revenue, 0))} total
              </span>
            ) : null
          }
        >
          {!trends && !trendsError ? (
            <Skeleton className="h-72 w-full" />
          ) : trendsError && !trends ? (
            <EmptyState compact title="Trend data unavailable" description="It will load when the connection returns." />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 200 }}>
                <AreaChart data={trends!.trends} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={colors.primary} stopOpacity={0.28} />
                      <stop offset="100%" stopColor={colors.primary} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke={colors.grid} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: colors.tick, fontSize: 12 }} />
                  <YAxis
                    width={64}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: colors.tick, fontSize: 12 }}
                    tickFormatter={(v) => formatMoneyCompact(v)}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelFormatter={(label) => trends!.trends.find((t) => t.month === label)?.month_full ?? label}
                    formatter={(value, name) =>
                      name === "revenue" ? [formatMoney(value), "Revenue"] : [formatNumber(value), "Bookings"]
                    }
                  />
                  <Area type="monotone" dataKey="revenue" stroke={colors.primary} strokeWidth={2} fill="url(#rev)" />
                  <Area type="monotone" dataKey="bookings" stroke="transparent" fill="transparent" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel title="Fleet status" description={d ? `${d.fleet.total} operational vehicles` : "Where every car is right now"}>
          {loading ? (
            <Skeleton className="h-72 w-full" />
          ) : fleetTotal === 0 ? (
            <EmptyState compact icon={CarFront} title="No vehicles yet" description="Cars registered by the transport manager appear here." />
          ) : (
            <div className="flex flex-col items-center gap-4 sm:flex-row xl:flex-col">
              <div className="relative h-44 w-44 shrink-0">
                <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 200 }}>
                  <PieChart>
                    <Pie data={fleetSegments} dataKey="value" nameKey="label" innerRadius={56} outerRadius={80} paddingAngle={2} stroke="none">
                      {fleetSegments.map((s) => (
                        <Cell key={s.key} fill={s.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [`${v} car${Number(v) === 1 ? "" : "s"}`, n]} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="tabular text-2xl font-semibold text-foreground">{d!.fleet.utilisation.toFixed(0)}%</span>
                  <span className="text-xs text-muted">utilised</span>
                </div>
              </div>
              <ul className="w-full space-y-2">
                {fleetSegments.map((s) => (
                  <li key={s.key} className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex items-center gap-2 text-muted">
                      <span className="size-2.5 rounded-full" style={{ backgroundColor: s.color }} aria-hidden />
                      {s.label}
                    </span>
                    <span className="tabular font-medium text-foreground">
                      {s.value}
                      <span className="ml-1.5 text-xs font-normal text-muted">{Math.round((s.value / fleetTotal) * 100)}%</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      </div>

      {/* Attention + recent bookings */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel
          title="Needs attention"
          description="Returns, pickups and fleet issues"
          bodyClassName=""
          actions={
            <Link href="/dashboard/bookings" className="text-xs font-medium text-primary-text hover:underline">
              All bookings
            </Link>
          }
        >
          {loading ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          ) : attention.length === 0 && !d?.alerts.fleet?.length ? (
            <EmptyState compact icon={CalendarCheck} title="Nothing needs attention" description="No overdue cars and nothing due back today." />
          ) : (
            <ul className="divide-y divide-border">
              {attention.map(({ r, k }) => (
                <AttentionRow key={`${k}-${r.id}`} row={r} kind={k} />
              ))}
              {d?.alerts.fleet?.map((a, i) => (
                <li key={`${a.car_id}-${a.kind}-${i}`}>
                  <Link href={`/dashboard/cars/${a.car_id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-muted/60 sm:px-5">
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-full ${
                        a.level === "danger" ? "bg-danger-soft text-danger-text" : "bg-warning-soft text-warning-text"
                      }`}
                    >
                      <ShieldAlert className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {a.car} <span className="font-normal text-muted">· {a.license_plate}</span>
                      </p>
                      <p className="truncate text-xs text-muted">
                        {a.title}
                        {a.date ? ` · ${formatDate(a.date)}` : ""}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Latest bookings"
          description="Most recent activity from the transport desk"
          bodyClassName=""
          actions={
            <Link href="/dashboard/bookings" className="text-xs font-medium text-primary-text hover:underline">
              View all
            </Link>
          }
        >
          {loading ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          ) : !d?.recent_bookings.length ? (
            <EmptyState compact title="No bookings yet" />
          ) : (
            <ul className="divide-y divide-border">
              {d.recent_bookings.map((b) => (
                <li key={b.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{b.customer}</p>
                    <p className="truncate text-xs text-muted">
                      {b.car} · {formatDate(b.start_date, { day: "numeric", month: "short" })} – {formatDate(b.end_date, { day: "numeric", month: "short" })}
                    </p>
                  </div>
                  <div className="hidden text-right sm:block">
                    <p className="tabular text-sm font-medium text-foreground">{formatMoney(b.total_amount)}</p>
                    <p className="text-xs text-muted">{titleCase(b.payment_status)}</p>
                  </div>
                  <StatusBadge status={b.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* Weekly bookings + top vehicles */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel
          title="Bookings this week"
          description="New bookings per day"
          actions={
            trends?.dailyBookings ? (
              <span className="tabular text-xs text-muted">
                {trends.dailyBookings.reduce((s, x) => s + Number(x.bookings), 0)} total
              </span>
            ) : null
          }
        >
          {!trends ? (
            <Skeleton className="h-56 w-full" />
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 200 }}>
                <BarChart data={trends.dailyBookings} margin={{ top: 8, right: 0, left: -24, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={colors.grid} />
                  <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: colors.tick, fontSize: 12 }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: colors.tick, fontSize: 12 }} />
                  <Tooltip
                    cursor={{ fill: colors.primarySoft }}
                    contentStyle={tooltipStyle}
                    labelFormatter={(l) => {
                      const day = trends.dailyBookings.find((x) => x.day === l);
                      return day ? formatDate(day.full_day, { weekday: "long", day: "numeric", month: "short" }) : l;
                    }}
                    formatter={(v) => [formatNumber(v), "Bookings"]}
                  />
                  <Bar dataKey="bookings" fill={colors.primary} radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel
          className="xl:col-span-2"
          title="Top earning vehicles"
          description="Lifetime revenue earned, excluding VAT/levies"
          bodyClassName=""
          actions={
            <Link href="/dashboard/cars" className="text-xs font-medium text-primary-text hover:underline">
              Fleet
            </Link>
          }
        >
          {!trends ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          ) : !trends.topCars.length ? (
            <EmptyState compact icon={CarFront} title="No paid bookings yet" />
          ) : (
            <ul className="divide-y divide-border">
              {trends.topCars.map((car, i) => (
                <li key={car.id}>
                  <Link href={`/dashboard/cars/${car.id}`} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-surface-muted/60 sm:px-5">
                    <span className="tabular w-5 text-sm font-medium text-muted">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-3">
                        <p className="truncate text-sm font-medium text-foreground">
                          {car.name} <span className="font-normal text-muted">· {car.license_plate}</span>
                        </p>
                        <p className="tabular shrink-0 text-sm font-semibold text-foreground">{formatMoney(car.revenue)}</p>
                      </div>
                      <div className="mt-1.5 flex items-center gap-3">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-muted">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${(car.revenue / topRevenue) * 100}%` }} />
                        </div>
                        <span className="tabular shrink-0 text-xs text-muted">{car.bookings} bookings</span>
                        <StatusBadge status={car.status} />
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
