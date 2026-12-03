"use client";

import Link from "next/link";
import { useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  CalendarDays,
  CarFront,
  Gauge,
  Info,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Wrench,
} from "lucide-react";
import Panel from "@/app/components/ui/Panel";
import StatCard from "@/app/components/ui/StatCard";
import EmptyState from "@/app/components/ui/EmptyState";
import { Badge, StatusBadge } from "@/app/components/ui/Badge";
import { DetailRow, Segmented } from "@/app/components/ui/Controls";
import { useChartColors } from "@/app/lib/charts";
import { formatDate, formatMoney, formatMoneyCompact, formatNumber, titleCase } from "@/app/lib/format";

/* Shape returned by GET /cars/:id/ (CarDetailSerializer). */
type Money = number | string | null | undefined;
type TimelineEvent = {
  id: string;
  event_type: string;
  title: string;
  description?: string;
  date: string;
  amount?: number;
  cost?: number;
  status?: string;
  icon?: string;
};
type Maintenance = {
  id: string;
  date: string;
  type_display?: string;
  type?: string;
  title?: string;
  description?: string;
  cost?: Money;
  garage?: string;
  status?: string;
  status_display?: string;
};
type Policy = {
  id: string;
  insurance_company?: string;
  provider?: string;
  policy_number?: string;
  policy_type?: string;
  start_date: string;
  end_date: string;
  insurance_amount?: Money;
  status?: string;
};
type CarBooking = {
  id: string;
  customer?: { first_name?: string; last_name?: string; phone?: string };
  start_date: string;
  end_date: string;
  total_amount?: Money;
  status: string;
  payment_status?: string;
};
export type CarDetail = {
  id: string;
  make: string;
  model: string;
  year: number;
  color?: string;
  color_hex?: string;
  license_plate?: string;
  vin?: string;
  status: string;
  status_display?: string;
  fuel_type?: string;
  transmission?: string;
  seats?: number;
  mileage?: number;
  features?: string[];
  description?: string;
  images?: string[];
  purchase_price?: Money;
  purchase_date?: string;
  current_value?: Money;
  created_at?: string;
  total_revenue?: Money;
  total_expenses?: Money;
  timeline_events?: TimelineEvent[];
  maintenance_records?: Maintenance[];
  insurance_policies?: Policy[];
  bookings?: CarBooking[];
  analytics_data?: {
    monthly_data?: { month: string; month_short: string; revenue: number; bookings: number }[];
    summary?: { total_bookings?: number; average_revenue_per_booking?: number };
    performance_metrics?: { utilization_rate?: number; revenue_growth?: number; booking_growth?: number };
  };
};

const num = (v: Money) => Number(v) || 0;

const EVENT_STYLE: Record<string, { icon: typeof Info; cls: string }> = {
  maintenance: { icon: Wrench, cls: "bg-warning-soft text-warning-text" },
  insurance: { icon: ShieldCheck, cls: "bg-info-soft text-info-text" },
  booking: { icon: CalendarDays, cls: "bg-primary-soft text-primary-text" },
  accident: { icon: AlertTriangle, cls: "bg-danger-soft text-danger-text" },
  status_change: { icon: RefreshCw, cls: "bg-surface-muted text-muted" },
  revenue: { icon: Banknote, cls: "bg-success-soft text-success-text" },
};

function insuranceState(end: string) {
  const days = Math.ceil((new Date(end).getTime() - Date.now()) / 86_400_000);
  if (days < 0) return { label: "Expired", tone: "danger" as const, days };
  if (days <= 30) return { label: `${days}d left`, tone: "warning" as const, days };
  return { label: "Active", tone: "success" as const, days };
}

type Tab = "overview" | "performance" | "bookings" | "maintenance" | "insurance";

export default function CarDetailContent({ car }: { car: CarDetail }) {
  const colors = useChartColors();
  const [tab, setTab] = useState<Tab>("overview");
  const [photo, setPhoto] = useState(0);

  const timeline = car.timeline_events ?? [];
  const maintenance = car.maintenance_records ?? [];
  const policies = car.insurance_policies ?? [];
  const bookings = car.bookings ?? [];
  const monthly = car.analytics_data?.monthly_data ?? [];
  const perf = car.analytics_data?.performance_metrics ?? {};
  const summary = car.analytics_data?.summary ?? {};

  const revenue = num(car.total_revenue);
  const expenses = num(car.total_expenses);
  const profit = revenue - expenses;
  const purchase = num(car.purchase_price);
  const payback = purchase ? Math.min(100, (profit / purchase) * 100) : null;
  const currentPolicy = [...policies].sort((a, b) => +new Date(b.end_date) - +new Date(a.end_date))[0];
  const images = car.images ?? [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link href="/dashboard/cars" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
          <ArrowLeft className="size-4" /> Fleet
        </Link>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                {car.make} {car.model} <span className="font-normal text-muted">{car.year}</span>
              </h1>
              <StatusBadge status={car.status} />
            </div>
            <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted">
              <span className="rounded border border-border bg-surface-muted px-1.5 font-mono text-xs text-foreground">{car.license_plate}</span>
              <span>·</span>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded-full ring-1 ring-border" style={{ backgroundColor: car.color_hex || undefined }} aria-hidden />
                {titleCase(car.color)}
              </span>
              {car.purchase_date && (
                <>
                  <span>·</span>
                  <span>In fleet since {formatDate(car.purchase_date, { month: "short", year: "numeric" })}</span>
                </>
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Lifetime revenue" value={formatMoney(revenue)} icon={Banknote} tone="success" hint={`${summary.total_bookings ?? bookings.length} paid bookings`} />
        <StatCard label="Expenses" value={formatMoney(expenses)} icon={Wrench} tone="warning" hint={`${maintenance.length} maintenance records`} />
        <StatCard
          label="Net profit"
          value={formatMoney(profit)}
          icon={TrendingUp}
          tone={profit >= 0 ? "success" : "danger"}
          hint={payback !== null ? `${payback.toFixed(0)}% of purchase price recovered` : undefined}
        />
        <StatCard
          label="Utilisation"
          value={perf.utilization_rate != null ? `${perf.utilization_rate.toFixed(0)}%` : "—"}
          icon={Gauge}
          tone="info"
          hint={summary.average_revenue_per_booking ? `${formatMoney(summary.average_revenue_per_booking)} per booking` : undefined}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Main */}
        <div className="min-w-0 space-y-4 xl:col-span-2">
          <Segmented
            label="Vehicle sections"
            value={tab}
            onChange={setTab}
            options={[
              { value: "overview", label: "Timeline" },
              { value: "performance", label: "Performance" },
              { value: "bookings", label: "Bookings", count: bookings.length },
              { value: "maintenance", label: "Maintenance", count: maintenance.length },
              { value: "insurance", label: "Insurance", count: policies.length },
            ]}
          />

          {tab === "overview" && (
            <Panel title="Vehicle timeline" description="Bookings, maintenance, insurance and status changes">
              {timeline.length ? (
                <ol className="relative space-y-5 before:absolute before:top-2 before:bottom-2 before:left-[15px] before:w-px before:bg-border">
                  {timeline.map((e) => {
                    const style = EVENT_STYLE[e.event_type] ?? { icon: Info, cls: "bg-surface-muted text-muted" };
                    const Icon = style.icon;
                    return (
                      <li key={`${e.event_type}-${e.id}`} className="relative flex gap-4">
                        <span className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full ring-4 ring-surface ${style.cls}`}>
                          <Icon className="size-4" aria-hidden />
                        </span>
                        <div className="min-w-0 flex-1 pt-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                            <p className="text-sm font-medium text-foreground">{e.title}</p>
                            <time className="text-xs text-muted">{formatDate(e.date)}</time>
                          </div>
                          {e.description && <p className="mt-0.5 text-sm text-muted">{e.description}</p>}
                          <div className="mt-1 flex flex-wrap gap-2">
                            {!!e.amount && <Badge tone="success">{formatMoney(e.amount)}</Badge>}
                            {!!e.cost && <Badge tone="warning">Cost {formatMoney(e.cost)}</Badge>}
                            {e.status && <StatusBadge status={e.status} />}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <EmptyState compact title="No activity yet" description="Bookings, servicing and insurance events will appear here." />
              )}
            </Panel>
          )}

          {tab === "performance" && (
            <Panel title="Monthly performance" description="Revenue and bookings over the past year">
              {monthly.length ? (
                <>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 200 }}>
                      <ComposedChart data={monthly} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                        <CartesianGrid vertical={false} stroke={colors.grid} />
                        <XAxis dataKey="month_short" tickLine={false} axisLine={false} tick={colors.axisTick} />
                        <YAxis yAxisId="money" tickLine={false} axisLine={false} tick={colors.axisTick} width={64} tickFormatter={(v) => formatMoneyCompact(v)} />
                        <YAxis yAxisId="count" orientation="right" allowDecimals={false} tickLine={false} axisLine={false} tick={colors.axisTick} width={28} />
                        <Tooltip
                          cursor={{ fill: colors.primarySoft }}
                          contentStyle={colors.tooltip}
                          labelFormatter={(l) => monthly.find((m) => m.month_short === l)?.month ?? l}
                          formatter={(v, n) => (n === "revenue" ? [formatMoney(v), "Revenue"] : [formatNumber(v), "Bookings"])}
                        />
                        <Bar yAxisId="money" dataKey="revenue" fill={colors.success} radius={[4, 4, 0, 0]} maxBarSize={28} />
                        <Line yAxisId="count" type="monotone" dataKey="bookings" stroke={colors.primary} strokeWidth={2} dot={false} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 sm:grid-cols-4">
                    {[
                      ["Utilisation", perf.utilization_rate != null ? `${perf.utilization_rate.toFixed(1)}%` : "—"],
                      ["Revenue growth", perf.revenue_growth != null ? `${perf.revenue_growth.toFixed(1)}%` : "—"],
                      ["Booking growth", perf.booking_growth != null ? `${perf.booking_growth.toFixed(1)}%` : "—"],
                      ["Avg. booking", summary.average_revenue_per_booking ? formatMoney(summary.average_revenue_per_booking) : "—"],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-xs text-muted">{label}</dt>
                        <dd className="tabular mt-0.5 font-semibold text-foreground">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              ) : (
                <EmptyState compact title="No performance data yet" />
              )}
            </Panel>
          )}

          {tab === "bookings" && (
            <Panel title="Recent bookings" description="Last 10 rentals of this vehicle" bodyClassName="">
              {bookings.length ? (
                <div className="overflow-x-auto">
                  <table className="table-base">
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Period</th>
                        <th className="text-right">Amount</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.map((b) => (
                        <tr key={b.id}>
                          <td className="font-medium">
                            {[b.customer?.first_name, b.customer?.last_name].filter(Boolean).join(" ") || "—"}
                          </td>
                          <td className="whitespace-nowrap text-muted">
                            {formatDate(b.start_date, { day: "numeric", month: "short" })} – {formatDate(b.end_date)}
                          </td>
                          <td className="tabular text-right">{formatMoney(b.total_amount)}</td>
                          <td>
                            <StatusBadge status={b.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState compact icon={CalendarDays} title="Never booked yet" />
              )}
            </Panel>
          )}

          {tab === "maintenance" && (
            <Panel title="Maintenance history" description="Recorded by the transport manager" bodyClassName="">
              {maintenance.length ? (
                <div className="overflow-x-auto">
                  <table className="table-base">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Work</th>
                        <th>Garage</th>
                        <th className="text-right">Cost</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {maintenance.map((m) => (
                        <tr key={m.id}>
                          <td className="whitespace-nowrap text-muted">{formatDate(m.date)}</td>
                          <td>
                            <p className="font-medium text-foreground">{m.title || m.type_display || titleCase(m.type)}</p>
                            {m.description && <p className="max-w-xs truncate text-xs text-muted">{m.description}</p>}
                          </td>
                          <td>{m.garage || "—"}</td>
                          <td className="tabular text-right">{formatMoney(m.cost)}</td>
                          <td>{m.status && <StatusBadge status={m.status} label={m.status_display} />}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState compact icon={Wrench} title="No maintenance recorded" />
              )}
            </Panel>
          )}

          {tab === "insurance" && (
            <Panel title="Insurance policies">
              {policies.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {policies.map((p) => {
                    const s = insuranceState(p.end_date);
                    return (
                      <div key={p.id} className="rounded-xl border border-border p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-medium text-foreground">{p.insurance_company || p.provider}</p>
                            <p className="text-xs text-muted">
                              {titleCase(p.policy_type)} · #{p.policy_number}
                            </p>
                          </div>
                          <Badge tone={s.tone} dot>
                            {s.label}
                          </Badge>
                        </div>
                        <dl className="mt-3 divide-y divide-border">
                          <DetailRow label="Cover">
                            {formatDate(p.start_date)} – {formatDate(p.end_date)}
                          </DetailRow>
                          <DetailRow label="Premium">{formatMoney(p.insurance_amount)}</DetailRow>
                        </dl>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState compact icon={ShieldCheck} title="No insurance on record" description="The transport manager adds policies when registering the car." />
              )}
            </Panel>
          )}
        </div>

        {/* Side */}
        <aside className="space-y-6">
          <div className="card overflow-hidden">
            <div className="aspect-[16/10] bg-surface-muted">
              {images.length ? (
                // eslint-disable-next-line @next/next/no-img-element -- external media host
                <img src={images[photo]} alt={`${car.make} ${car.model}`} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-muted/40">
                  <CarFront className="size-12" aria-hidden />
                </div>
              )}
            </div>
            {images.length > 1 && (
              <div className="scrollbar-hide flex gap-2 overflow-x-auto p-3">
                {images.map((src, i) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setPhoto(i)}
                    aria-label={`Photo ${i + 1}`}
                    className={`h-12 w-16 shrink-0 overflow-hidden rounded-md border-2 ${i === photo ? "border-primary" : "border-transparent opacity-70 hover:opacity-100"}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <Panel title="Specifications">
            <dl className="divide-y divide-border">
              <DetailRow label="Fuel">{titleCase(car.fuel_type) || "—"}</DetailRow>
              <DetailRow label="Transmission">{titleCase(car.transmission) || "—"}</DetailRow>
              <DetailRow label="Seats">{car.seats ?? "—"}</DetailRow>
              <DetailRow label="Mileage">{car.mileage != null ? `${formatNumber(car.mileage)} km` : "—"}</DetailRow>
              <DetailRow label="VIN">
                <span className="font-mono text-xs">{car.vin || "—"}</span>
              </DetailRow>
            </dl>
            {!!car.features?.length && (
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-3">
                {car.features.map((f) => (
                  <Badge key={f}>{f}</Badge>
                ))}
              </div>
            )}
          </Panel>

          <Panel title="Investment">
            <dl className="divide-y divide-border">
              <DetailRow label="Purchase price">{purchase ? formatMoney(purchase) : "—"}</DetailRow>
              <DetailRow label="Purchased">{formatDate(car.purchase_date)}</DetailRow>
              <DetailRow label="Current value">{car.current_value ? formatMoney(car.current_value) : "—"}</DetailRow>
              <DetailRow label="Insurance">
                {currentPolicy ? (
                  <Badge tone={insuranceState(currentPolicy.end_date).tone} dot>
                    {insuranceState(currentPolicy.end_date).label}
                  </Badge>
                ) : (
                  <Badge tone="danger">None</Badge>
                )}
              </DetailRow>
            </dl>
            {payback !== null && (
              <div className="mt-3 border-t border-border pt-3">
                <div className="mb-1.5 flex justify-between text-xs">
                  <span className="text-muted">Cost recovered</span>
                  <span className="tabular font-medium text-foreground">{Math.max(0, payback).toFixed(0)}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                  <div className="h-full rounded-full bg-success" style={{ width: `${Math.max(0, payback)}%` }} />
                </div>
              </div>
            )}
          </Panel>
        </aside>
      </div>
    </div>
  );
}
