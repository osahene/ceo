"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useReactToPrint } from "react-to-print";
import * as XLSX from "xlsx";
import {
  AlertTriangle,
  Banknote,
  BookOpen,
  CarFront,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FileText,
  Gauge,
  Info,
  Printer,
  RefreshCw,
  Scale,
  TrendingUp,
  Wallet,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import type { AppDispatch } from "@/app/lib/store/store";
import {
  fetchFinancialProjections,
  fetchFinancialReport,
  selectFinancialProjections,
  selectFinancialReport,
  selectReportsError,
  selectReportsLoading,
  type FetchReportParams,
  type FinancialReport,
  type Kpi,
  type StatementRow,
} from "@/app/lib/store/slices/reportsSlice";
import PageHeader from "@/app/components/ui/PageHeader";
import StatCard from "@/app/components/ui/StatCard";
import Panel from "@/app/components/ui/Panel";
import EmptyState, { ErrorState } from "@/app/components/ui/EmptyState";
import { Badge } from "@/app/components/ui/Badge";
import { Segmented, Skeleton } from "@/app/components/ui/Controls";
import { useChartColors } from "@/app/lib/charts";
import { formatDate, formatDateTime, formatMoney, formatMoneyCompact } from "@/app/lib/format";
import { useOnDataSynced } from "@/app/lib/live";

type ReportType = FetchReportParams["type"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const now = new Date();
const YEARS = Array.from({ length: 6 }, (_, i) => now.getFullYear() - i);

/** Accounting style: negatives in brackets, zero as a dash. */
const acct = (v: number | null | undefined) => {
  if (v === null || v === undefined) return "";
  if (Math.abs(v) < 0.005) return "–";
  const s = Math.abs(v).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return v < 0 ? `(${s})` : s;
};

function kpiValue(k: { value: number | null; unit: string }) {
  if (k.value === null) return "n/a";
  if (k.unit === "GHS") return formatMoney(k.value);
  if (k.unit === "%") return `${k.value.toFixed(1)}%`;
  if (k.unit === "x") return `${k.value.toFixed(2)}x`;
  if (k.unit === "days") return `${k.value.toLocaleString()} days`;
  return k.value.toLocaleString();
}

/** A statement with a comparative column, laid out the way an accountant would print it. */
function Statement({ rows, current, previous }: { rows: StatementRow[]; current: string; previous: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[28rem] text-sm">
        <thead>
          <tr className="border-b border-border text-xs text-muted">
            <th className="py-2 text-left font-medium" />
            <th className="w-36 py-2 text-right font-medium">{current}</th>
            <th className="w-36 py-2 text-right font-medium">{previous}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            if (r.kind === "header")
              return (
                <tr key={r.key}>
                  <td colSpan={3} className="pt-4 pb-1 text-xs font-semibold tracking-wide text-muted uppercase">
                    {r.label}
                  </td>
                </tr>
              );
            const strong = r.kind === "subtotal" || r.kind === "total" || r.kind === "grand";
            const line = r.kind === "grand" ? "border-t-2 border-b-4 border-double border-foreground/60" : strong ? "border-t border-border" : "";
            return (
              <tr key={r.key} className={line}>
                <td
                  className={`py-1.5 ${strong ? "font-semibold text-foreground" : r.kind === "memo" ? "text-xs text-muted italic" : "text-muted"}`}
                  style={{ paddingLeft: `${r.indent * 1}rem` }}
                >
                  {r.label}
                  {r.note && <span className="block text-xs font-normal text-muted">{r.note}</span>}
                </td>
                <td className={`tabular py-1.5 text-right ${strong ? "font-semibold text-foreground" : "text-foreground"}`}>{acct(r.amount)}</td>
                <td className={`tabular py-1.5 text-right ${strong ? "font-medium" : ""} text-muted`}>{acct(r.previous)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const periodLabelFor = (type: ReportType, year: number, quarter: number, month: number) =>
  type === "annual" ? String(year) : type === "quarterly" ? `Q${quarter} ${year}` : `${MONTHS[month - 1]} ${year}`;

const HEADLINE: { key: string; icon: LucideIcon; invert?: boolean }[] = [
  { key: "revenue", icon: TrendingUp },
  { key: "net_profit", icon: Banknote },
  { key: "cash_collected", icon: Wallet },
  { key: "cash_balance", icon: Wallet },
  { key: "utilisation", icon: Gauge },
  { key: "adr", icon: CarFront },
  { key: "ebitda", icon: Scale },
  { key: "dso", icon: Clock, invert: true },
];
const INVERTED = new Set(["dso", "cancellation_rate"]);

function exportToExcel(report: FinancialReport) {
  const wb = XLSX.utils.book_new();
  const cur = report.period.label;
  const prev = report.previous_period.label;
  const sheet = (rows: StatementRow[], c = cur, p = prev) => [
    ["", `${c} (GHS)`, `${p} (GHS)`],
    ...rows.map((r) => [`${"  ".repeat(r.indent)}${r.label}`, r.amount ?? "", r.previous ?? ""]),
  ];
  const head = [
    ["YOS Car Rentals - Financial report (unaudited, management accounts)"],
    ["Period", `${report.period.start} to ${report.period.end}`],
    ["Reference", report.report_id],
    ["Generated", report.generated_at],
    [],
  ];
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([...head, ["Measure", cur, prev, "Change %"], ...report.kpis.map((k) => [`${k.label} (${k.unit})`, k.value ?? "", k.previous ?? "", k.change ?? ""])]),
    "Key figures"
  );
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sheet(report.income_statement)), "Income statement");
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet(sheet(report.balance_sheet.rows, `As at ${report.period.end}`, `As at ${report.previous_period.end}`)),
    "Balance sheet"
  );
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sheet(report.cash_flow)), "Cash flow");
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([["Group", "Ratio", "Value", "Unit", "Meaning"], ...report.ratios.flatMap((g) => g.items.map((r) => [g.group, r.label, r.value ?? "n/a", r.unit, r.note]))]),
    "Ratios"
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ["Vehicle", "Plate", "Revenue", "Maintenance", "Insurance", "Depreciation", "Contribution", "Margin %", "Rental days", "Available days", "Utilisation %", "Avg daily rate", "Book value"],
      ...report.vehicles.map((v) => [
        `${v.year} ${v.make} ${v.model}`,
        v.license_plate,
        v.revenue,
        v.maintenance,
        v.insurance,
        v.depreciation,
        v.contribution,
        v.margin ?? "",
        v.rental_days,
        v.available_days,
        v.utilisation,
        v.adr ?? "",
        v.book_value,
      ]),
    ]),
    "Vehicles"
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ["Age", "Bookings", "Amount (GHS)"],
      ...report.receivables.buckets.map((b) => [b.label, b.count, b.amount]),
      [],
      ["Booking", "Customer", "Amount (GHS)", "Days overdue"],
      ...report.receivables.largest.map((r) => [r.reference, r.customer, r.amount, r.days_overdue]),
    ]),
    "Receivables"
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ["Basis of preparation"],
      [report.basis.accounting],
      [`Rental prices include ${report.basis.rental_tax_rate}% VAT/levies, shown as a liability until paid to GRA.`],
      [`Vehicles depreciated straight-line over ${report.basis.useful_life_years} years to a ${report.basis.residual_rate}% residual value.`],
      [`Income tax estimated at ${report.basis.corporate_tax_rate}% of each year's profit (nil for a loss).`],
      ["Unaudited management accounts."],
      [],
      ["Commentary"],
      ...report.analysis.commentary.map((c) => [c]),
      [],
      ["Risks", "Level", "Detail"],
      ...report.analysis.risks.map((r) => [r.risk, r.level, r.detail]),
      [],
      ["Data checks"],
      ...report.data_checks.map((c) => [c]),
    ]),
    "Notes"
  );
  XLSX.writeFile(wb, `YOS-Financial-Report-${report.report_id}.xlsx`);
}

export default function FinancialReportPage() {
  const dispatch = useDispatch<AppDispatch>();
  const colors = useChartColors();
  const reportRef = useRef<HTMLDivElement>(null);

  const [reportType, setReportType] = useState<ReportType>("quarterly");
  const [year, setYear] = useState(now.getFullYear());
  const [quarter, setQuarter] = useState(Math.ceil((now.getMonth() + 1) / 3));
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [growth, setGrowth] = useState(15);

  const report = useSelector(selectFinancialReport);
  const projections = useSelector(selectFinancialProjections);
  const loading = useSelector(selectReportsLoading);
  const error = useSelector(selectReportsError);

  const fetchReport = useCallback(() => {
    const params: FetchReportParams = { type: reportType, year: String(year) };
    if (reportType === "quarterly") params.quarter = quarter;
    if (reportType === "monthly") params.month = month;
    void dispatch(fetchFinancialReport(params));
  }, [dispatch, reportType, year, quarter, month]);

  const fetchOutlook = useCallback(() => {
    void dispatch(fetchFinancialProjections({ years: 3, growth_rate: growth }));
  }, [dispatch, growth]);

  useEffect(fetchReport, [fetchReport]);
  // Projections only re-run when the growth assumption is applied, not on every keystroke.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(fetchOutlook, [dispatch]);
  useOnDataSynced(fetchReport);

  const handlePrint = useReactToPrint({
    contentRef: reportRef,
    documentTitle: `YOS-Financial-Report-${report?.report_id ?? periodLabelFor(reportType, year, quarter, month)}`,
  });

  const kpi = (key: string): Kpi | undefined => report?.kpis.find((k) => k.key === key);
  const cur = report?.period.label ?? "";
  const prev = report?.previous_period.label ?? "";
  const headlineKeys = new Set(HEADLINE.map((h) => h.key));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial reports"
        description="Income statement, balance sheet and cash flow on an accrual basis, with comparatives - ready for the board or the bank."
        actions={
          <>
            <Link href="/dashboard/reports/ledger" className="btn btn-secondary">
              <BookOpen className="size-4" />
              Ledger
            </Link>
            <button type="button" className="btn btn-secondary" onClick={() => report && exportToExcel(report)} disabled={!report}>
              <FileSpreadsheet className="size-4" />
              Excel
            </button>
            <button type="button" className="btn btn-primary" onClick={() => handlePrint()} disabled={!report}>
              <Printer className="size-4" />
              Print / PDF
            </button>
          </>
        }
      />

      {/* Controls */}
      <div className="card flex flex-col gap-3 p-3 sm:flex-row sm:flex-wrap sm:items-center">
        <Segmented
          label="Report period"
          value={reportType}
          onChange={setReportType}
          options={[
            { value: "monthly", label: "Monthly" },
            { value: "quarterly", label: "Quarterly" },
            { value: "annual", label: "Annual" },
          ]}
        />
        <div className="flex flex-wrap gap-2">
          <select aria-label="Year" className="input w-auto py-1.5" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          {reportType === "quarterly" && (
            <select aria-label="Quarter" className="input w-auto py-1.5" value={quarter} onChange={(e) => setQuarter(Number(e.target.value))}>
              <option value={1}>Q1 · Jan–Mar</option>
              <option value={2}>Q2 · Apr–Jun</option>
              <option value={3}>Q3 · Jul–Sep</option>
              <option value={4}>Q4 · Oct–Dec</option>
            </select>
          )}
          {reportType === "monthly" && (
            <select aria-label="Month" className="input w-auto py-1.5" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          )}
        </div>
        <button type="button" className="btn btn-ghost sm:ml-auto" onClick={fetchReport} disabled={loading}>
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          {loading ? "Generating…" : "Regenerate"}
        </button>
      </div>

      {loading && !report ? (
        <div className="space-y-6">
          <Skeleton className="h-28" />
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
          <Skeleton className="h-80" />
        </div>
      ) : error && !report ? (
        <div className="card">
          <ErrorState message={error} onRetry={fetchReport} />
        </div>
      ) : !report || !Array.isArray(report.kpis) ? (
        <div className="card">
          <EmptyState icon={FileText} title="No report yet" description="Choose a period to generate the financial report." />
        </div>
      ) : (
        <div ref={reportRef} className={`space-y-6 ${loading ? "opacity-60 transition-opacity" : ""}`}>
          {/* Letterhead */}
          <div className="card overflow-hidden">
            <div className="flex flex-col gap-4 border-l-4 border-primary p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold tracking-wider text-primary-text uppercase">Management accounts · {cur}</p>
                <h2 className="mt-1 text-xl font-semibold text-foreground">YOS Car Rentals</h2>
                <p className="print-only mt-1 text-sm">
                  Opposite Shell filling station, Mango Down, Patasi, Kumasi, Ghana · +233 54 621 3027 · +233 24 445 5757
                </p>
                <p className="mt-1 text-sm text-muted">
                  {formatDate(report.period.start)} – {formatDate(report.period.end)} · compared with {prev} · Ref {report.report_id}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge tone="neutral">Unaudited</Badge>
                  {report.period.is_partial && <Badge tone="warning">Period in progress - figures to date</Badge>}
                  {report.balance_sheet.balanced ? (
                    <Badge tone="success">Balance sheet balances</Badge>
                  ) : (
                    <Badge tone="danger">Balance sheet out by {formatMoney(report.balance_sheet.difference)}</Badge>
                  )}
                </div>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xs text-muted">Revenue (excl. VAT/levies)</p>
                <p className="tabular text-2xl font-semibold text-foreground">{formatMoney(kpi("revenue")?.value)}</p>
              </div>
            </div>
          </div>

          {/* Data problems first: they change how every figure below should be read. */}
          {report.data_checks.length > 0 && (
            <div className="card border-warning/40 bg-warning-soft/40 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-warning-text">
                <AlertTriangle className="size-4" aria-hidden /> Complete these records before sharing this report
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-6 text-sm text-foreground">
                {report.data_checks.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
              <Link href="/dashboard/reports/ledger" className="mt-2 inline-block text-sm font-medium text-primary-text hover:underline">
                Open the ledger →
              </Link>
            </div>
          )}

          {/* Headline KPIs */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {HEADLINE.map(({ key, icon, invert }) => {
              const k = kpi(key);
              if (!k) return null;
              const neg = k.unit === "GHS" && (k.value ?? 0) < 0;
              return (
                <StatCard
                  key={key}
                  label={k.label}
                  value={kpiValue(k)}
                  icon={icon}
                  tone={neg ? "danger" : "primary"}
                  delta={k.change}
                  deltaLabel={`vs ${prev}`}
                  invertDelta={invert}
                  hint={k.hint ?? undefined}
                />
              );
            })}
          </div>

          {/* Commentary + risks */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Panel title="Commentary" description="Written from the figures in this report">
              <ul className="space-y-2 text-sm leading-relaxed text-foreground">
                {report.analysis.commentary.map((c) => (
                  <li key={c} className="flex gap-2">
                    <Info className="mt-0.5 size-4 shrink-0 text-primary-text" aria-hidden />
                    {c}
                  </li>
                ))}
              </ul>
            </Panel>
            <Panel title="Risks to watch">
              {report.analysis.risks.length ? (
                <ul className="space-y-2">
                  {report.analysis.risks.map((r) => (
                    <li key={r.risk} className="rounded-lg border border-border p-3">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-medium text-foreground">{r.risk}</p>
                        <Badge tone={r.level === "High" ? "danger" : r.level === "Medium" ? "warning" : "neutral"}>{r.level}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted">{r.detail}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState compact icon={CheckCircle2} title="No risks flagged by the figures" />
              )}
            </Panel>
          </div>

          {/* Statements */}
          <Panel title="Income statement" description={`For ${cur}, with ${prev} for comparison (GHS)`}>
            <Statement rows={report.income_statement} current={cur} previous={prev} />
          </Panel>

          <Panel
            title="Balance sheet"
            description={`As at ${formatDate(report.period.end)}, compared with the start of the period (GHS)`}
            actions={
              report.balance_sheet.balanced ? (
                <Badge tone="success">
                  <CheckCircle2 className="size-3.5" /> Balanced
                </Badge>
              ) : (
                <Badge tone="danger">
                  <XCircle className="size-3.5" /> Out by {formatMoney(report.balance_sheet.difference)}
                </Badge>
              )
            }
          >
            <Statement rows={report.balance_sheet.rows} current={formatDate(report.period.end)} previous={formatDate(report.period.start)} />
          </Panel>

          <Panel title="Cash flow statement" description={`Direct method, ${cur} (GHS)`}>
            <Statement rows={report.cash_flow} current={cur} previous={prev} />
          </Panel>

          {/* Trend */}
          {report.trend.length > 0 && (
            <Panel title="Twelve-month trend" description={`Revenue, net profit and cash collected per month up to ${formatDate(report.period.end, { month: "long", year: "numeric" })}`}>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 200 }}>
                  <ComposedChart data={report.trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={colors.grid} />
                    <XAxis dataKey="period" tickLine={false} axisLine={false} tick={colors.axisTick} />
                    <YAxis width={64} tickLine={false} axisLine={false} tick={colors.axisTick} tickFormatter={(v) => formatMoneyCompact(v)} />
                    <Tooltip contentStyle={colors.tooltip} formatter={(v) => formatMoney(v)} />
                    <Legend />
                    <Bar dataKey="revenue" name="Revenue" fill={colors.primary} radius={[4, 4, 0, 0]} />
                    <Line type="monotone" dataKey="cash_collected" name="Cash collected" stroke={colors.series[2]} strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="net_profit" name="Net profit" stroke={colors.success} strokeWidth={2} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          )}

          {/* Ratios */}
          <Panel title="Financial ratios" description="What a lender or investor will look at">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {report.ratios.map((g) => (
                <div key={g.group} className="rounded-xl border border-border p-4">
                  <h3 className="text-sm font-semibold text-foreground">{g.group}</h3>
                  <dl className="mt-2 space-y-2.5">
                    {g.items.map((r) => (
                      <div key={r.key}>
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <dt className="text-foreground">{r.label}</dt>
                          <dd className="tabular font-medium text-foreground">{kpiValue(r)}</dd>
                        </div>
                        <p className="text-xs text-muted">{r.note}</p>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          </Panel>

          {/* Other operating measures */}
          <Panel title="Operating measures" bodyClassName="">
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Measure</th>
                    <th className="text-right">{cur}</th>
                    <th className="text-right">{prev}</th>
                    <th className="text-right">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {report.kpis
                    .filter((k) => !headlineKeys.has(k.key))
                    .map((k) => {
                      const good = k.change === null ? null : INVERTED.has(k.key) ? k.change < 0 : k.change > 0;
                      return (
                        <tr key={k.key}>
                          <td>
                            <p className="text-foreground">{k.label}</p>
                            {k.hint && <p className="text-xs text-muted">{k.hint}</p>}
                          </td>
                          <td className="tabular text-right">{kpiValue(k)}</td>
                          <td className="tabular text-right text-muted">{kpiValue({ value: k.previous, unit: k.unit })}</td>
                          <td className={`tabular text-right ${good === null ? "text-muted" : good ? "text-success-text" : "text-danger-text"}`}>
                            {k.change === null ? "–" : `${k.change > 0 ? "+" : ""}${k.change.toFixed(1)}%`}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </Panel>

          {/* Vehicles */}
          <Panel title="Vehicle profitability" description="Revenue earned less each car's own costs (maintenance, insurance, depreciation)" bodyClassName="">
            {report.vehicles.length ? (
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Vehicle</th>
                      <th className="text-right">Revenue</th>
                      <th className="text-right">Car costs</th>
                      <th className="text-right">Contribution</th>
                      <th className="w-44">Utilisation</th>
                      <th className="text-right">Avg daily rate</th>
                      <th className="text-right">Book value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.vehicles.map((v) => (
                      <tr key={v.vehicle_id}>
                        <td>
                          <Link href={`/dashboard/cars/${v.vehicle_id}`} className="font-medium text-foreground hover:text-primary-text">
                            {v.make} {v.model}
                          </Link>
                          <p className="text-xs text-muted">
                            {v.year} · <span className="font-mono">{v.license_plate}</span>
                          </p>
                        </td>
                        <td className="tabular text-right">{formatMoney(v.revenue)}</td>
                        <td className="tabular text-right text-muted" title={`Maintenance ${formatMoney(v.maintenance)} · Insurance ${formatMoney(v.insurance)} · Depreciation ${formatMoney(v.depreciation)}`}>
                          {formatMoney(v.maintenance + v.insurance + v.depreciation)}
                        </td>
                        <td className={`tabular text-right font-semibold ${v.contribution >= 0 ? "text-success-text" : "text-danger-text"}`}>{formatMoney(v.contribution)}</td>
                        <td>
                          <div className="flex items-center gap-2">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted">
                              <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, v.utilisation)}%` }} />
                            </div>
                            <span className="tabular w-12 text-right text-xs text-muted">{v.utilisation.toFixed(0)}%</span>
                          </div>
                          <p className="text-xs text-muted">
                            {v.rental_days} of {v.available_days} days
                          </p>
                        </td>
                        <td className="tabular text-right">{v.adr === null ? "–" : formatMoney(v.adr)}</td>
                        <td className="tabular text-right">{formatMoney(v.book_value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState compact icon={CarFront} title="No cars in the fleet during this period" />
            )}
          </Panel>

          {/* Customers + receivables */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Panel title="Customers" description={`Customers whose rental started in ${cur}`}>
              <dl className="grid grid-cols-3 gap-3 text-center">
                {[
                  ["Active", report.customers.active],
                  ["New", report.customers.new],
                  ["Returning", report.customers.returning],
                ].map(([label, n]) => (
                  <div key={label} className="rounded-lg bg-surface-muted p-3">
                    <dt className="text-xs text-muted">{label}</dt>
                    <dd className="tabular text-xl font-semibold text-foreground">{n}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-sm text-muted">
                {report.customers.retention_rate !== null
                  ? `${report.customers.retention_rate}% of ${prev}'s customers rented again.`
                  : `No customers in ${prev} to compare with.`}
                {report.customers.top_customer_share !== null && ` The largest customer brought ${report.customers.top_customer_share}% of revenue.`}
              </p>
              {report.customers.top.length > 0 && (
                <ul className="mt-3 divide-y divide-border text-sm">
                  {report.customers.top.slice(0, 5).map((c) => (
                    <li key={c.id} className="flex justify-between gap-3 py-1.5">
                      <span className="truncate text-foreground">{c.name}</span>
                      <span className="tabular text-muted">
                        {formatMoney(c.revenue)} · {c.share ?? 0}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Money owed by customers" description={`At ${formatDate(report.period.end)}, by days since the rental ended`}>
              <ul className="space-y-2">
                {report.receivables.buckets.map((b) => (
                  <li key={b.key} className="flex items-center justify-between text-sm">
                    <span className={b.key === "d90p" && b.amount > 0 ? "font-medium text-danger-text" : "text-foreground"}>{b.label}</span>
                    <span className="tabular text-muted">
                      {b.count} · {formatMoney(b.amount)}
                    </span>
                  </li>
                ))}
              </ul>
              {report.receivables.largest.length > 0 && (
                <table className="mt-4 w-full text-sm">
                  <thead>
                    <tr className="text-xs text-muted">
                      <th className="py-1 text-left font-medium">Booking</th>
                      <th className="py-1 text-left font-medium">Customer</th>
                      <th className="py-1 text-right font-medium">Owed</th>
                      <th className="py-1 text-right font-medium">Days late</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.receivables.largest.map((r) => (
                      <tr key={r.booking_id} className="border-t border-border">
                        <td className="py-1.5">
                          <span className="font-mono text-xs">#{r.reference}</span>
                        </td>
                        <td className="py-1.5">{r.customer}</td>
                        <td className="tabular py-1.5 text-right">{formatMoney(r.amount)}</td>
                        <td className="tabular py-1.5 text-right">{r.days_overdue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Panel>
          </div>

          {/* Outlook */}
          {projections && (
            <Panel
              title="Three-year outlook"
              description={`From the last twelve months of actual results (${formatDate(projections.base.from)} – ${formatDate(projections.base.to)})`}
              actions={
                <form
                  className="screen-only flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    fetchOutlook();
                  }}
                >
                  <label htmlFor="growth" className="text-xs text-muted">
                    Growth %
                  </label>
                  <input
                    id="growth"
                    type="number"
                    min={-90}
                    max={200}
                    className="input w-20 py-1"
                    value={growth}
                    onChange={(e) => setGrowth(Number(e.target.value))}
                  />
                  <button type="submit" className="btn btn-secondary btn-sm">
                    Apply
                  </button>
                </form>
              }
              bodyClassName=""
            >
              <p className="px-5 pt-3 text-sm text-muted">
                Last twelve months: revenue {formatMoney(projections.base.revenue)}, net profit {formatMoney(projections.base.net_profit)}
                {projections.base.net_margin !== null && ` (${projections.base.net_margin}% margin)`}
                {projections.base.actual_growth !== null && `; revenue grew ${projections.base.actual_growth}% on the year before`}.
              </p>
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Year</th>
                      {projections.scenarios.map((s) => (
                        <th key={s.scenario} className="text-right">
                          {s.scenario} ({s.growth_rate.toFixed(0)}% a year)
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {projections.scenarios[0]?.years.map((y, i) => (
                      <tr key={y.year}>
                        <td className="font-medium">{y.year}</td>
                        {projections.scenarios.map((s) => (
                          <td key={s.scenario} className="tabular text-right">
                            {formatMoney(s.years[i].revenue)}
                            <span className="block text-xs text-muted">profit {formatMoney(s.years[i].net_profit)}</span>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="px-5 py-3 text-xs text-muted">
                {projections.assumptions.margins} {projections.assumptions.note}
              </p>
            </Panel>
          )}

          {/* Basis of preparation */}
          <Panel title="Basis of preparation">
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
              <li>{report.basis.accounting} Money received before a rental is earned is shown as a customer deposit (a liability).</li>
              <li>Rental prices include {report.basis.rental_tax_rate}% VAT/levies; that part is not revenue and is owed to GRA until paid.</li>
              <li>
                Vehicles are depreciated straight-line over {report.basis.useful_life_years} years to a {report.basis.residual_rate}% residual value. Insurance
                premiums are spread over the period of cover.
              </li>
              <li>Salaries are expensed at gross pay; deductions are owed until remitted. Income tax is estimated at {report.basis.corporate_tax_rate}% of profit.</li>
              <li>Capital, loans, running costs and tax payments come from the ledger. These are unaudited management accounts.</li>
            </ul>
          </Panel>

          {/* Print-only signatures */}
          <div className="print-only mt-10 text-sm">
            <div className="flex justify-between">
              <div>
                <div className="w-64 border-b border-dotted border-gray-500 pt-12" />
                <p className="mt-2">Dennis Oduro Akomeah</p>
                <p className="text-gray-600">Chief Executive Officer</p>
              </div>
              <div>
                <div className="w-64 border-b border-dotted border-gray-500 pt-12" />
                <p className="mt-2">&nbsp;</p>
                <p className="text-gray-600">Finance Officer</p>
              </div>
            </div>
            <p className="mt-6 text-center text-xs text-gray-500">
              Ref {report.report_id} · Generated {formatDateTime(report.generated_at)} · Unaudited
            </p>
          </div>
        </div>
      )}

      <p className="screen-only flex items-center gap-1.5 text-xs text-muted">
        <TrendingUp className="size-3.5" aria-hidden />
        Figures update as the transport manager records bookings, payments, maintenance and payroll, and as you add ledger entries.
      </p>
    </div>
  );
}
