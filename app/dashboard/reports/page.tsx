"use client";

/* eslint-disable @typescript-eslint/no-explicit-any -- report sections are free-form JSON from the API */
import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useReactToPrint } from "react-to-print";
import * as XLSX from "xlsx";
import { Banknote, Building2, CarFront, CheckCircle2, FileSpreadsheet, FileText, Printer, RefreshCw, TrendingUp, Users } from "lucide-react";
import type { AppDispatch } from "@/app/lib/store/store";
import {
  fetchFinancialProjections,
  fetchFinancialReport,
  selectFinancialProjections,
  selectFinancialReport,
  selectReportsError,
  selectReportsLoading,
} from "@/app/lib/store/slices/reportsSlice";
import PageHeader from "@/app/components/ui/PageHeader";
import StatCard from "@/app/components/ui/StatCard";
import Panel from "@/app/components/ui/Panel";
import EmptyState, { ErrorState } from "@/app/components/ui/EmptyState";
import { Badge } from "@/app/components/ui/Badge";
import { Segmented, Skeleton } from "@/app/components/ui/Controls";
import { useChartColors } from "@/app/lib/charts";
import { formatDate, formatDateTime, formatMoney, formatMoneyCompact, formatPercent, titleCase } from "@/app/lib/format";
import { useOnDataSynced } from "@/app/lib/live";

type ReportType = "monthly" | "quarterly" | "annual";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const now = new Date();
const YEARS = Array.from({ length: 6 }, (_, i) => now.getFullYear() - i);

function StatementRow({ label, value, strong, indent, tone }: { label: string; value: number; strong?: boolean; indent?: boolean; tone?: "success" | "danger" }) {
  return (
    <tr className={strong ? "border-t border-border" : ""}>
      <td className={`py-2 ${indent ? "pl-4" : ""} ${strong ? "font-semibold text-foreground" : "text-muted"}`}>{label}</td>
      <td
        className={`tabular py-2 text-right ${strong ? "font-semibold" : ""} ${
          tone === "success" ? "text-success-text" : tone === "danger" ? "text-danger-text" : "text-foreground"
        }`}
      >
        {formatMoney(value)}
      </td>
    </tr>
  );
}

const pretty = (key: string) => titleCase(key.replace(/_/g, " "));
const periodLabelFor = (type: ReportType, year: number, quarter: number, month: number) =>
  type === "annual" ? String(year) : type === "quarterly" ? `Q${quarter} ${year}` : `${MONTHS[month - 1]} ${year}`;
const isPercentKey = (k: string) => /ratio|margin|rate|roi|return|growth|utili[sz]ation/i.test(k);

export default function FinancialReportPage() {
  const dispatch = useDispatch<AppDispatch>();
  const colors = useChartColors();
  const reportRef = useRef<HTMLDivElement>(null);

  const [reportType, setReportType] = useState<ReportType>("quarterly");
  const [year, setYear] = useState(now.getFullYear());
  const [quarter, setQuarter] = useState(Math.ceil((now.getMonth() + 1) / 3));
  const [month, setMonth] = useState(now.getMonth() + 1);

  const report = useSelector(selectFinancialReport);
  const projections = useSelector(selectFinancialProjections);
  const loading = useSelector(selectReportsLoading);
  const error = useSelector(selectReportsError);

  const fetchData = useCallback(() => {
    const params: Parameters<typeof fetchFinancialReport>[0] = { type: reportType, year: String(year) };
    if (reportType === "quarterly") params.quarter = quarter;
    if (reportType === "monthly") params.month = month;
    void dispatch(fetchFinancialReport(params));
    void dispatch(fetchFinancialProjections({ years: 3, growth_rate: 15 }));
  }, [dispatch, reportType, year, quarter, month]);

  useEffect(fetchData, [fetchData]);
  useOnDataSynced(fetchData);

  const handlePrint = useReactToPrint({
    contentRef: reportRef,
    documentTitle: `YOS-Financial-Report-${report?.report_id ?? periodLabelFor(reportType, year, quarter, month)}`,
  });

  const exportToExcel = () => {
    if (!report) return;
    const wb = XLSX.utils.book_new();
    const k = report.executive_summary.key_highlights;
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ["YOS Car Rentals - Financial Report"],
        ["Period", `${report.period.start} to ${report.period.end}`],
        ["Report ID", report.report_id],
        [],
        ["Total revenue (GHS)", k.total_revenue],
        ["Net profit (GHS)", k.net_profit],
        ["Profit margin (%)", k.profit_margin],
        ["Total assets (GHS)", k.total_assets],
        ["Return on investment (%)", k.return_on_investment],
        ["Fleet utilisation (%)", k.fleet_utilization],
      ]),
      "Summary"
    );
    const is = report.income_statement;
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ["Income statement", "GHS"],
        ["Booking revenue", is.operating_revenue.booking_revenue],
        ["Late fee revenue", is.operating_revenue.late_fee_revenue],
        ["Total revenue", is.operating_revenue.total_operating_revenue],
        [],
        ["Maintenance", is.operating_expenses.maintenance],
        ["Insurance", is.operating_expenses.insurance],
        ["Salaries", is.operating_expenses.salaries],
        ["Total expenses", is.operating_expenses.total_operating_expenses],
        [],
        ["EBITDA", is.ebitda],
        ["Net income", is.net_income],
      ]),
      "Income statement"
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ["Vehicle", "Plate", "Revenue (GHS)", "Maintenance (GHS)", "Profit (GHS)", "Utilisation (%)", "Bookings"],
        ...report.vehicle_performance.map((v: any) => [`${v.make} ${v.model}`, v.license_plate, v.revenue, v.maintenance_cost, v.profit, v.utilization_rate, v.bookings_count]),
      ]),
      "Vehicles"
    );
    XLSX.writeFile(wb, `YOS-Financial-Report-${report.report_id}.xlsx`);
  };

  const k = report?.executive_summary?.key_highlights;
  const is = report?.income_statement;
  const expenses = is
    ? [
        { name: "Salaries", value: Number(is.operating_expenses.salaries) || 0 },
        { name: "Maintenance", value: Number(is.operating_expenses.maintenance) || 0 },
        { name: "Insurance", value: Number(is.operating_expenses.insurance) || 0 },
      ]
    : [];
  const expenseTotal = expenses.reduce((s, e) => s + e.value, 0);
  const periodLabel = periodLabelFor(reportType, year, quarter, month);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial reports"
        description="Income, costs, vehicle profitability and outlook - ready to print for the board or the bank."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={exportToExcel} disabled={!report}>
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
        <button type="button" className="btn btn-ghost sm:ml-auto" onClick={fetchData} disabled={loading}>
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
          <ErrorState message={error} onRetry={fetchData} />
        </div>
      ) : !report || !k || !is ? (
        <div className="card">
          <EmptyState icon={FileText} title="No report yet" description="Choose a period to generate the financial report." />
        </div>
      ) : (
        <div ref={reportRef} className={`space-y-6 ${loading ? "opacity-60 transition-opacity" : ""}`}>
          {/* Letterhead */}
          <div className="card overflow-hidden">
            <div className="flex flex-col gap-4 border-l-4 border-primary p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold tracking-wider text-primary-text uppercase">Financial report · {periodLabel}</p>
                <h2 className="mt-1 text-xl font-semibold text-foreground">YOS Car Rentals</h2>
                <p className="print-only mt-1 text-sm">
                  Opposite Shell filling station, Mango Down, Patasi, Kumasi, Ghana · +233 54 621 3027 · +233 24 445 5757
                </p>
                <p className="mt-1 text-sm text-muted">
                  {formatDate(report.period.start)} – {formatDate(report.period.end)} · Generated {formatDateTime(report.generated_at)} · Ref {report.report_id}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xs text-muted">Total revenue</p>
                <p className="tabular text-2xl font-semibold text-foreground">{formatMoney(k.total_revenue)}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard
              label="Net profit"
              value={formatMoney(k.net_profit)}
              icon={Banknote}
              tone={k.net_profit >= 0 ? "success" : "danger"}
              hint={`${formatPercent(k.profit_margin)} margin`}
            />
            <StatCard label="Total assets" value={formatMoney(k.total_assets)} icon={Building2} tone="info" hint={`${formatPercent(k.return_on_investment)} return on assets`} />
            <StatCard label="Fleet utilisation" value={formatPercent(k.fleet_utilization)} icon={CarFront} tone="primary" />
            <StatCard label="Customer growth" value={formatPercent(k.customer_growth ?? 0)} icon={Users} tone={(k.customer_growth ?? 0) >= 0 ? "success" : "danger"} />
          </div>

          {/* Summary */}
          <Panel title="Executive summary">
            <div className="space-y-4 text-sm leading-relaxed text-muted">
              {report.executive_summary.business_overview && <p>{report.executive_summary.business_overview}</p>}
              <div className="grid gap-4 md:grid-cols-2">
                {report.executive_summary.financial_performance && (
                  <div>
                    <h3 className="mb-1 font-semibold text-foreground">Financial performance</h3>
                    <p>{report.executive_summary.financial_performance}</p>
                  </div>
                )}
                {report.executive_summary.outlook && (
                  <div>
                    <h3 className="mb-1 font-semibold text-foreground">Outlook</h3>
                    <p>{report.executive_summary.outlook}</p>
                  </div>
                )}
              </div>
            </div>
          </Panel>

          {/* Income statement + expense mix */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <Panel className="xl:col-span-2" title="Income statement" description={periodLabel}>
              <table className="w-full text-sm">
                <tbody>
                  <tr>
                    <td colSpan={2} className="pb-1 text-xs font-semibold tracking-wide text-muted uppercase">
                      Revenue
                    </td>
                  </tr>
                  <StatementRow indent label="Bookings" value={is.operating_revenue.booking_revenue} />
                  <StatementRow indent label="Late fees" value={is.operating_revenue.late_fee_revenue} />
                  <StatementRow strong label="Total revenue" value={is.operating_revenue.total_operating_revenue} />
                  <tr>
                    <td colSpan={2} className="pt-4 pb-1 text-xs font-semibold tracking-wide text-muted uppercase">
                      Operating expenses
                    </td>
                  </tr>
                  <StatementRow indent label="Salaries" value={is.operating_expenses.salaries} />
                  <StatementRow indent label="Maintenance" value={is.operating_expenses.maintenance} />
                  <StatementRow indent label="Insurance" value={is.operating_expenses.insurance} />
                  <StatementRow strong label="Total expenses" value={is.operating_expenses.total_operating_expenses} />
                  <tr>
                    <td colSpan={2} className="pt-3" />
                  </tr>
                  <StatementRow label="EBITDA" value={is.ebitda} />
                  <StatementRow strong label="Net income" value={is.net_income} tone={is.net_income >= 0 ? "success" : "danger"} />
                </tbody>
              </table>
            </Panel>

            <Panel title="Where the money goes" description="Share of operating expenses">
              {expenseTotal ? (
                <ul className="space-y-4">
                  {expenses.map((e, i) => (
                    <li key={e.name}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span className="text-foreground">{e.name}</span>
                        <span className="tabular text-muted">
                          {formatMoney(e.value)} · {((e.value / expenseTotal) * 100).toFixed(0)}%
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                        <div className="h-full rounded-full" style={{ width: `${(e.value / expenseTotal) * 100}%`, background: colors.series[i + 2] }} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState compact title="No expenses recorded" />
              )}
            </Panel>
          </div>

          {/* Trend */}
          {report.trend_analysis?.length > 0 && (
            <Panel title="Revenue trend" description="Revenue across the reporting period">
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 200 }}>
                  <AreaChart data={report.trend_analysis} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="rep-rev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={colors.primary} stopOpacity={0.25} />
                        <stop offset="100%" stopColor={colors.primary} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke={colors.grid} />
                    <XAxis dataKey="period" tickLine={false} axisLine={false} tick={colors.axisTick} />
                    <YAxis width={64} tickLine={false} axisLine={false} tick={colors.axisTick} tickFormatter={(v) => formatMoneyCompact(v)} />
                    <Tooltip contentStyle={colors.tooltip} formatter={(v, n) => (n === "revenue" ? [formatMoney(v), "Revenue"] : [v, titleCase(String(n))])} />
                    <Area type="monotone" dataKey="revenue" stroke={colors.primary} strokeWidth={2} fill="url(#rep-rev)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          )}

          {/* Vehicles */}
          <Panel title="Vehicle profitability" description="Revenue, maintenance and utilisation per car" bodyClassName="">
            {report.vehicle_performance?.length ? (
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Vehicle</th>
                      <th className="text-right">Revenue</th>
                      <th className="text-right">Maintenance</th>
                      <th className="text-right">Profit</th>
                      <th className="w-48">Utilisation</th>
                      <th className="text-right">Bookings</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...report.vehicle_performance]
                      .sort((a: any, b: any) => b.profit - a.profit)
                      .map((v: any) => (
                        <tr key={v.vehicle_id}>
                          <td>
                            <p className="font-medium text-foreground">
                              {v.make} {v.model}
                            </p>
                            <p className="text-xs text-muted">
                              {v.year} · <span className="font-mono">{v.license_plate}</span>
                            </p>
                          </td>
                          <td className="tabular text-right">{formatMoney(v.revenue)}</td>
                          <td className="tabular text-right">{formatMoney(v.maintenance_cost)}</td>
                          <td className={`tabular text-right font-semibold ${v.profit >= 0 ? "text-success-text" : "text-danger-text"}`}>{formatMoney(v.profit)}</td>
                          <td>
                            <div className="flex items-center gap-2">
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted">
                                <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, v.utilization_rate)}%` }} />
                              </div>
                              <span className="tabular w-12 text-right text-xs text-muted">{Number(v.utilization_rate).toFixed(0)}%</span>
                            </div>
                          </td>
                          <td className="tabular text-right">{v.bookings_count}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState compact icon={CarFront} title="No vehicle activity in this period" />
            )}
          </Panel>

          {/* Ratios */}
          {report.financial_ratios && (
            <Panel title="Financial ratios">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {Object.entries(report.financial_ratios as Record<string, Record<string, unknown>>).map(([category, ratios]) => (
                  <div key={category} className="rounded-xl border border-border p-4">
                    <h3 className="text-sm font-semibold text-foreground">{pretty(category)}</h3>
                    <dl className="mt-2 space-y-2">
                      {Object.entries(ratios ?? {}).map(([name, value]) => (
                        <div key={name} className="flex items-center justify-between gap-3 text-sm">
                          <dt className="text-muted">{pretty(name)}</dt>
                          <dd className="tabular font-medium text-foreground">
                            {typeof value === "number" ? (isPercentKey(name) ? formatPercent(value) : value.toFixed(2)) : String(value)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </div>
            </Panel>
          )}

          {/* Projections */}
          {projections?.projections?.length ? (
            <Panel
              title="Three-year outlook"
              description={`Projection assuming ${projections.assumptions?.revenue_growth_rate ?? 15}% annual revenue growth`}
              bodyClassName=""
            >
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Year</th>
                      <th className="text-right">Revenue</th>
                      <th className="text-right">Profit</th>
                      <th className="text-right">Margin</th>
                      <th className="text-right">Assets</th>
                      <th className="text-right">ROI</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projections.projections.map((p: any) => (
                      <tr key={p.year}>
                        <td className="font-medium">{p.year}</td>
                        <td className="tabular text-right">{formatMoney(p.revenue)}</td>
                        <td className="tabular text-right">{formatMoney(p.profit)}</td>
                        <td className="tabular text-right">{formatPercent(p.profit_margin)}</td>
                        <td className="tabular text-right">{formatMoney(p.assets)}</td>
                        <td className="tabular text-right">{formatPercent(p.roi)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="px-5 py-3 text-xs text-muted">Projections are estimates based on the current period and are not guarantees.</p>
            </Panel>
          ) : null}

          {/* MD&A + risks */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {report.management_discussion && (
              <Panel title="Management discussion">
                <div className="space-y-5 text-sm">
                  {Object.entries(report.management_discussion as Record<string, unknown>).map(([section, content]) => (
                    <div key={section}>
                      <h3 className="mb-1.5 font-semibold text-foreground">{pretty(section)}</h3>
                      {typeof content === "string" ? (
                        <p className="leading-relaxed text-muted">{content}</p>
                      ) : Array.isArray(content) ? (
                        <ul className="space-y-1.5">
                          {content.map((item, i) => (
                            <li key={i} className="flex items-start gap-2 text-muted">
                              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success-text" aria-hidden />
                              {String(item)}
                            </li>
                          ))}
                        </ul>
                      ) : content && typeof content === "object" ? (
                        <dl className="space-y-1">
                          {Object.entries(content as Record<string, unknown>).map(([kk, vv]) => (
                            <div key={kk} className="flex gap-2 text-muted">
                              <dt className="font-medium text-foreground">{pretty(kk)}:</dt>
                              <dd>{String(vv)}</dd>
                            </div>
                          ))}
                        </dl>
                      ) : null}
                    </div>
                  ))}
                </div>
              </Panel>
            )}

            {report.risk_assessment && (
              <Panel title="Risks & mitigation">
                <div className="space-y-4">
                  {Object.entries(report.risk_assessment as Record<string, any[]>).map(([category, risks]) => (
                    <div key={category}>
                      <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">{pretty(category)}</h3>
                      <ul className="space-y-2">
                        {(Array.isArray(risks) ? risks : []).map((r, i) => (
                          <li key={i} className="rounded-lg border border-border p-3">
                            <div className="flex items-start justify-between gap-3">
                              <p className="text-sm font-medium text-foreground">{r.risk}</p>
                              <Badge tone={r.level === "High" ? "danger" : r.level === "Medium" ? "warning" : "success"}>{r.level}</Badge>
                            </div>
                            <p className="mt-1 text-xs text-muted">Mitigation: {r.mitigation}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </Panel>
            )}
          </div>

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
              Ref {report.report_id} · Generated {formatDateTime(report.generated_at)}
            </p>
          </div>
        </div>
      )}

      <p className="screen-only flex items-center gap-1.5 text-xs text-muted">
        <TrendingUp className="size-3.5" aria-hidden />
        Figures update automatically as the transport manager records bookings, maintenance and payroll.
      </p>
    </div>
  );
}
