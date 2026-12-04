"use client";

import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  Banknote,
  CalendarDays,
  CarFront,
  ClipboardCheck,
  FileWarning,
  Gauge,
  Info,
  LogOut,
  Receipt,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Wrench,
} from "lucide-react";
import Modal from "@/app/components/ui/Modal";
import apiService from "@/app/utils/APIPaths";
import { apiErrorMessage } from "@/app/lib/errors";
import Panel from "@/app/components/ui/Panel";
import StatCard from "@/app/components/ui/StatCard";
import EmptyState from "@/app/components/ui/EmptyState";
import { Badge, StatusBadge } from "@/app/components/ui/Badge";
import { DetailRow, Field, Segmented } from "@/app/components/ui/Controls";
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
  by?: string;
};
type Alert = { level: "danger" | "warning"; kind: string; title: string; detail?: string; date?: string | null };
type Inspection = {
  id: string;
  kind_display: string;
  booking_reference?: string | null;
  odometer?: number | null;
  fuel_level?: number | null;
  checklist?: Record<string, boolean>;
  damage_notes?: string;
  notes?: string;
  recorded_at: string;
  recorded_by_name?: string;
};
type Incident = {
  id: string;
  event_type: string;
  event_type_display: string;
  title: string;
  description?: string;
  date: string;
  amount?: Money;
  responsible_display?: string;
  resolved: boolean;
  resolution?: string;
  created_by_name?: string;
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
  net_profit?: Money;
  roadworthy_expiry?: string | null;
  service_interval_km?: number;
  next_service_km?: number | null;
  next_service_date?: string | null;
  disposal_date?: string | null;
  disposal_amount?: Money;
  disposal_reason?: string;
  alerts?: Alert[];
  inspections?: Inspection[];
  incidents?: Incident[];
  timeline_events?: TimelineEvent[];
  maintenance_records?: Maintenance[];
  insurance_policies?: Policy[];
  bookings?: CarBooking[];
  analytics_data?: {
    monthly_data?: { month: string; month_short: string; revenue: number; bookings: number }[];
    summary?: {
      total_bookings?: number;
      average_revenue_per_booking?: number;
      maintenance?: number;
      insurance?: number;
      depreciation?: number;
      book_value?: number;
    };
    performance_metrics?: {
      utilization_rate?: number;
      revenue_growth?: number | null;
      booking_growth?: number | null;
      maintenance_cost_per_km?: number | null;
    };
    basis?: string;
  };
};

const num = (v: Money) => Number(v) || 0;

const EVENT_STYLE: Record<string, { icon: typeof Info; cls: string }> = {
  maintenance: { icon: Wrench, cls: "bg-warning-soft text-warning-text" },
  insurance: { icon: ShieldCheck, cls: "bg-info-soft text-info-text" },
  booking: { icon: CalendarDays, cls: "bg-primary-soft text-primary-text" },
  accident: { icon: AlertTriangle, cls: "bg-danger-soft text-danger-text" },
  status_change: { icon: RefreshCw, cls: "bg-surface-muted text-muted" },
  damage: { icon: AlertTriangle, cls: "bg-danger-soft text-danger-text" },
  fine: { icon: Receipt, cls: "bg-warning-soft text-warning-text" },
  inspection: { icon: ClipboardCheck, cls: "bg-surface-muted text-muted" },
  revenue: { icon: Banknote, cls: "bg-success-soft text-success-text" },
};

function insuranceState(end: string) {
  const days = Math.ceil((new Date(end).getTime() - Date.now()) / 86_400_000);
  if (days < 0) return { label: "Expired", tone: "danger" as const, days };
  if (days <= 30) return { label: `${days}d left`, tone: "warning" as const, days };
  return { label: "Active", tone: "success" as const, days };
}

type Tab = "overview" | "performance" | "bookings" | "maintenance" | "insurance" | "checks" | "incidents";

const today = () => new Date().toLocaleDateString("en-CA");

/** The car leaves the fleet: sold, written off or scrapped. Records the date and what was received. */
function DisposeModal({ car, onClose, onDone }: { car: CarDetail; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ date: today(), amount: "", reason: "" });
  const [busy, setBusy] = useState(false);
  const bookValue = num(car.current_value);
  const gain = f.amount === "" ? null : Number(f.amount) - bookValue;
  return (
    <Modal
      open
      onClose={onClose}
      title={`Remove ${car.make} ${car.model} from the fleet`}
      description="Use this when the car is sold, written off or scrapped. It stops being rented and is taken out of the assets on the balance sheet."
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={busy || f.amount === "" || Number(f.amount) < 0 || f.reason.trim().length < 3}
            onClick={async () => {
              setBusy(true);
              try {
                await apiService.retireCar(car.id, { disposal_date: f.date, disposal_amount: f.amount, reason: f.reason.trim() });
                toast.success("Car removed from the fleet");
                onDone();
                onClose();
              } catch (err) {
                toast.error(apiErrorMessage(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Saving…" : "Remove from fleet"}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date it left" htmlFor="dp-date" required>
            <input id="dp-date" type="date" className="input" max={today()} min={car.purchase_date} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          </Field>
          <Field label="Amount received (GH₵)" htmlFor="dp-amt" required hint="Sale price or insurance pay-out. Enter 0 if nothing.">
            <input id="dp-amt" type="number" min={0} step="0.01" className="input" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          </Field>
        </div>
        <Field label="Reason" htmlFor="dp-reason" required>
          <input id="dp-reason" className="input" placeholder="e.g. Sold to Kofi Mensah; Written off after accident" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
        </Field>
        <p className="rounded-lg bg-surface-muted p-3 text-sm text-muted">
          Book value today: <span className="tabular font-medium text-foreground">{formatMoney(bookValue)}</span>
          {gain !== null && (
            <>
              {" · "}
              {gain >= 0 ? "Gain" : "Loss"} on disposal:{" "}
              <span className={`tabular font-medium ${gain >= 0 ? "text-success-text" : "text-danger-text"}`}>{formatMoney(Math.abs(gain))}</span>
            </>
          )}
        </p>
      </div>
    </Modal>
  );
}

const ALERT_ICON: Record<string, typeof Info> = { insurance: ShieldCheck, roadworthy: FileWarning, service: Wrench, maintenance: Wrench, incident: AlertTriangle };

export default function CarDetailContent({ car, onChanged }: { car: CarDetail; onChanged?: () => void }) {
  const colors = useChartColors();
  const [tab, setTab] = useState<Tab>("overview");
  const [photo, setPhoto] = useState(0);
  const [disposing, setDisposing] = useState(false);
  const alerts = car.alerts ?? [];
  const inspections = car.inspections ?? [];
  const incidents = car.incidents ?? [];
  const openIncidents = incidents.filter((i) => !i.resolved).length;
  const retired = car.status === "retired" || !!car.disposal_date;

  const timeline = car.timeline_events ?? [];
  const maintenance = car.maintenance_records ?? [];
  const policies = car.insurance_policies ?? [];
  const bookings = car.bookings ?? [];
  const monthly = car.analytics_data?.monthly_data ?? [];
  const perf = car.analytics_data?.performance_metrics ?? {};
  const summary = car.analytics_data?.summary ?? {};

  // Lifetime, excluding VAT/levies; costs include insurance spread over cover and depreciation.
  const revenue = num(car.total_revenue);
  const expenses = num(car.total_expenses);
  const profit = revenue - expenses;
  // Book value when it left = cost less depreciation up to the disposal date.
  const disposalGain = car.disposal_date ? num(car.disposal_amount) - (num(car.purchase_price) - (summary.depreciation ?? 0)) : null;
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
          {!retired && (
            <button type="button" className="btn btn-secondary" onClick={() => setDisposing(true)}>
              <LogOut className="size-4" /> Sold / written off
            </button>
          )}
        </div>
      </div>

      {car.disposal_date && (
        <div className="card border-border bg-surface-muted p-4 text-sm">
          <p className="font-medium text-foreground">Left the fleet on {formatDate(car.disposal_date)}</p>
          <p className="text-muted">
            {car.disposal_reason || "No reason recorded"} · received {formatMoney(car.disposal_amount)}
          </p>
        </div>
      )}

      {alerts.length > 0 && (
        <Panel title="Needs attention" bodyClassName="">
          <ul className="divide-y divide-border">
            {alerts.map((a, i) => {
              const Icon = a.level === "danger" && a.kind !== "incident" ? AlertOctagon : (ALERT_ICON[a.kind] ?? AlertTriangle);
              return (
                <li key={`${a.kind}-${i}`} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                  <Icon className={`mt-0.5 size-4 shrink-0 ${a.level === "danger" ? "text-danger-text" : "text-warning-text"}`} aria-hidden />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">{a.title}</p>
                    {(a.detail || a.date) && (
                      <p className="text-xs text-muted">
                        {a.detail}
                        {a.detail && a.date ? " · " : ""}
                        {a.date ? formatDate(a.date) : ""}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Lifetime revenue" value={formatMoney(revenue)} icon={Banknote} tone="success" hint={`Excl. VAT/levies · ${summary.total_bookings ?? 0} rentals`} />
        <StatCard
          label="Car costs"
          value={formatMoney(expenses)}
          icon={Wrench}
          tone="warning"
          hint={`Repairs ${formatMoneyCompact(summary.maintenance ?? 0)} · insurance ${formatMoneyCompact(summary.insurance ?? 0)} · depreciation ${formatMoneyCompact(summary.depreciation ?? 0)}`}
        />
        <StatCard
          label="Contribution"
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
              { value: "checks", label: "Checks", count: inspections.length },
              { value: "incidents", label: "Incidents", count: openIncidents || undefined },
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
                          {e.by && <p className="text-xs text-muted">by {e.by}</p>}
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
                      ["Repairs per km", perf.maintenance_cost_per_km != null ? formatMoney(perf.maintenance_cost_per_km) : "—"],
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

          {tab === "checks" && (
            <Panel title="Condition checks" description="Recorded at every handover and return, and on routine walk-rounds" bodyClassName="">
              {inspections.length ? (
                <ul className="divide-y divide-border">
                  {inspections.map((i) => {
                    const missing = Object.entries(i.checklist ?? {})
                      .filter(([, ok]) => !ok)
                      .map(([k]) => titleCase(k.replace(/_/g, " ")));
                    return (
                      <li key={i.id} className="px-4 py-3 sm:px-5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="text-sm font-medium text-foreground">
                            {i.kind_display}
                            {i.booking_reference && <span className="ml-2 font-mono text-xs text-muted">#{i.booking_reference}</span>}
                          </p>
                          <p className="text-xs text-muted">
                            {formatDate(i.recorded_at)}
                            {i.recorded_by_name ? ` · ${i.recorded_by_name}` : ""}
                          </p>
                        </div>
                        <p className="text-sm text-muted">
                          {i.odometer != null ? `${formatNumber(i.odometer)} km` : "No odometer"} · fuel {i.fuel_level ?? "—"}%
                        </p>
                        {missing.length > 0 && <p className="text-sm text-warning-text">Missing: {missing.join(", ")}</p>}
                        {i.damage_notes && <p className="text-sm text-danger-text">Damage: {i.damage_notes}</p>}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <EmptyState compact icon={ClipboardCheck} title="No condition checks yet" />
              )}
            </Panel>
          )}

          {tab === "incidents" && (
            <Panel title="Accidents, damage and fines" description="Closed by the transport manager once settled" bodyClassName="">
              {incidents.length ? (
                <ul className="divide-y divide-border">
                  {incidents.map((i) => (
                    <li key={i.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:px-5">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground">
                          {i.event_type_display}: {i.title}
                        </p>
                        {i.description && <p className="text-sm text-muted">{i.description}</p>}
                        <p className="text-xs text-muted">
                          {formatDate(i.date)}
                          {i.responsible_display ? ` · ${i.responsible_display}` : ""}
                          {i.created_by_name ? ` · logged by ${i.created_by_name}` : ""}
                        </p>
                        {i.resolved && i.resolution && <p className="mt-1 text-sm text-success-text">Resolved: {i.resolution}</p>}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {num(i.amount) > 0 && <span className="tabular text-sm">{formatMoney(i.amount)}</span>}
                        <Badge tone={i.resolved ? "success" : "warning"}>{i.resolved ? "Resolved" : "Open"}</Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState compact icon={AlertTriangle} title="No incidents recorded" />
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

          <Panel title="Papers and servicing">
            <dl className="divide-y divide-border">
              <DetailRow label="Roadworthy expires">{car.roadworthy_expiry ? formatDate(car.roadworthy_expiry) : "Not recorded"}</DetailRow>
              <DetailRow label="Next service">
                {[car.next_service_km != null ? `${formatNumber(car.next_service_km)} km` : null, car.next_service_date ? formatDate(car.next_service_date) : null]
                  .filter(Boolean)
                  .join(" or ") || "Not scheduled"}
              </DetailRow>
              <DetailRow label="Service every">{formatNumber(car.service_interval_km ?? 5000)} km</DetailRow>
            </dl>
          </Panel>

          <Panel title="Investment">
            <dl className="divide-y divide-border">
              <DetailRow label="Purchase price">{purchase ? formatMoney(purchase) : "—"}</DetailRow>
              <DetailRow label="Purchased">{formatDate(car.purchase_date)}</DetailRow>
              <DetailRow label="Depreciation to date">{formatMoney(summary.depreciation ?? 0)}</DetailRow>
              <DetailRow label="Book value">{car.disposal_date ? "Disposed" : formatMoney(car.current_value)}</DetailRow>
              {disposalGain !== null && (
                <DetailRow label={disposalGain >= 0 ? "Gain on disposal" : "Loss on disposal"}>{formatMoney(Math.abs(disposalGain))}</DetailRow>
              )}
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

      {disposing && <DisposeModal car={car} onClose={() => setDisposing(false)} onDone={() => onChanged?.()} />}
    </div>
  );
}
