"use client";

import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Ban, Banknote, CalendarDays, ChevronRight, Download, KeyRound } from "lucide-react";
import PageHeader from "@/app/components/ui/PageHeader";
import StatCard from "@/app/components/ui/StatCard";
import Panel from "@/app/components/ui/Panel";
import Pagination from "@/app/components/ui/Pagination";
import EmptyState, { ErrorState } from "@/app/components/ui/EmptyState";
import { StatusBadge } from "@/app/components/ui/Badge";
import { SearchInput, Segmented, Skeleton } from "@/app/components/ui/Controls";
import BookingModal from "./bookingModal/BookingModal";
import {
  fetchBookingById,
  fetchBookingTrends,
  fetchBookings,
  fetchDashboardMetrics,
  selectBookingTrends,
  selectBookings,
  selectBookingsPagination,
  selectDashboardMetrics,
  setSelectedBooking,
} from "@/app/lib/store/slices/bookingsSlice";
import type { AppDispatch, RootState } from "@/app/lib/store/store";
import type { Booking } from "@/app/lib/store/types/bookings";
import { useChartColors } from "@/app/lib/charts";
import { useDebounced, downloadCsv } from "@/app/lib/hooks";
import { useOnDataSynced } from "@/app/lib/live";
import { formatDate, formatMoney, formatMoneyCompact, formatNumber, titleCase } from "@/app/lib/format";

const PAGE_SIZE = 20; // matches the API's page size

type Period = "7" | "30" | "90" | "365";
const PERIODS: { value: Period; label: string; months: number }[] = [
  { value: "7", label: "7 days", months: 1 },
  { value: "30", label: "30 days", months: 3 },
  { value: "90", label: "Quarter", months: 6 },
  { value: "365", label: "Year", months: 12 },
];

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "reserved", label: "Reserved" },
  { value: "rented", label: "On rent" },
  { value: "extended_booking", label: "Extended" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const vehicleOf = (b: Booking) => b.car_details ?? b.car;
const customerName = (b: Booking) => `${b.customer?.first_name ?? ""} ${b.customer?.last_name ?? ""}`.trim() || "—";
const paidOf = (b: Booking) => (b.payment_status === "paid" ? Number(b.total_amount) : Number(b.amount_paid || 0));
const nights = (b: Booking) =>
  Math.max(1, Math.round((new Date(b.end_date).getTime() - new Date(b.start_date).getTime()) / 86_400_000));

export default function BookingsPage() {
  const dispatch = useDispatch<AppDispatch>();
  const colors = useChartColors();

  const bookings = useSelector(selectBookings);
  const metrics = useSelector(selectDashboardMetrics);
  const trends = useSelector(selectBookingTrends);
  const pagination = useSelector(selectBookingsPagination);
  const selectedBooking = useSelector((s: RootState) => s.bookings.selectedBooking);

  const [period, setPeriod] = useState<Period>("30");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [tableLoading, setTableLoading] = useState(true);
  const [tableError, setTableError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const debouncedSearch = useDebounced(search);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    const months = PERIODS.find((p) => p.value === period)?.months ?? 3;
    await Promise.all([
      dispatch(fetchDashboardMetrics({ days: Number(period) })),
      dispatch(fetchBookingTrends({ months })),
    ]);
    setOverviewLoading(false);
  }, [dispatch, period]);

  const loadTable = useCallback(async () => {
    setTableLoading(true);
    const result = await dispatch(
      fetchBookings({
        page,
        page_size: PAGE_SIZE,
        ...(status !== "all" ? { status } : {}),
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
      })
    );
    setTableError(fetchBookings.rejected.match(result) ? String(result.payload ?? "Couldn't load bookings") : null);
    setTableLoading(false);
  }, [dispatch, page, status, debouncedSearch]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetch; state updates happen around the request
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetch; state updates happen around the request
    void loadTable();
  }, [loadTable]);

  const refreshAll = useCallback(() => {
    void loadOverview();
    void loadTable();
  }, [loadOverview, loadTable]);
  useOnDataSynced(refreshAll);

  const openBooking = async (id: string) => {
    setOpeningId(id);
    await dispatch(fetchBookingById(id));
    setOpeningId(null);
  };

  const exportCsv = () =>
    downloadCsv(
      `yos-bookings-${new Date().toISOString().slice(0, 10)}.csv`,
      bookings.map((b) => ({
        Reference: b.id.slice(0, 8).toUpperCase(),
        Customer: customerName(b),
        Phone: b.customer?.phone ?? "",
        Vehicle: `${vehicleOf(b)?.make ?? ""} ${vehicleOf(b)?.model ?? ""}`.trim(),
        Plate: vehicleOf(b)?.license_plate ?? "",
        Start: b.start_date,
        End: b.end_date,
        "Total (GHS)": b.total_amount,
        "Paid (GHS)": paidOf(b),
        Payment: titleCase(b.payment_status),
        Status: titleCase(b.status),
      }))
    );

  const cancelRate = metrics.total_bookings ? (metrics.cancelled / metrics.total_bookings) * 100 : 0;
  const makes = trends.vehicle_distribution ?? [];
  const makeMax = Math.max(1, ...makes.map((m) => m.value));
  const periodLabel = PERIODS.find((p) => p.value === period)?.label.toLowerCase();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bookings"
        description="Every rental the transport manager has recorded, with payments and returns."
        actions={
          <>
            <Segmented label="Period" value={period} onChange={setPeriod} options={PERIODS.map(({ value, label }) => ({ value, label }))} />
            <button type="button" className="btn btn-secondary" onClick={exportCsv} disabled={!bookings.length}>
              <Download className="size-4" />
              <span className="hidden sm:inline">Export</span>
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Bookings" value={formatNumber(metrics.total_bookings)} icon={CalendarDays} hint={`Last ${periodLabel}`} loading={overviewLoading} />
        <StatCard label="Cars out now" value={formatNumber(metrics.active_bookings)} icon={KeyRound} tone="info" hint="On rent or extended" loading={overviewLoading} />
        <StatCard label="Paid revenue" value={formatMoney(metrics.revenue)} icon={Banknote} tone="success" hint={`Last ${periodLabel}`} loading={overviewLoading} />
        <StatCard
          label="Cancellations"
          value={formatNumber(metrics.cancelled)}
          icon={Ban}
          tone={cancelRate > 15 ? "danger" : "neutral"}
          hint={`${cancelRate.toFixed(1)}% of bookings`}
          loading={overviewLoading}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Booking volume & value" description="Bookings per month and their total value">
          {overviewLoading && !trends.chart_data.length ? (
            <Skeleton className="h-72 w-full" />
          ) : !trends.chart_data.length ? (
            <EmptyState compact title="No bookings in this period" />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 200 }}>
                <ComposedChart data={trends.chart_data} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={colors.grid} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tick={colors.axisTick} />
                  <YAxis yAxisId="count" allowDecimals={false} tickLine={false} axisLine={false} tick={colors.axisTick} width={32} />
                  <YAxis
                    yAxisId="money"
                    orientation="right"
                    tickLine={false}
                    axisLine={false}
                    tick={colors.axisTick}
                    width={64}
                    tickFormatter={(v) => formatMoneyCompact(v)}
                  />
                  <Tooltip
                    cursor={{ fill: colors.primarySoft }}
                    contentStyle={colors.tooltip}
                    formatter={(v, n) => (n === "revenue" ? [formatMoney(v), "Value"] : [formatNumber(v), "Bookings"])}
                  />
                  <Bar yAxisId="count" dataKey="bookings" fill={colors.primary} radius={[4, 4, 0, 0]} maxBarSize={32} />
                  <Line yAxisId="money" type="monotone" dataKey="revenue" stroke={colors.success} strokeWidth={2} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-3 flex items-center gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ background: colors.primary }} /> Bookings
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-3 rounded" style={{ background: colors.success }} /> Value
            </span>
          </div>
        </Panel>

        <Panel title="Most booked makes" description="Share of bookings by manufacturer">
          {overviewLoading && !makes.length ? (
            <Skeleton className="h-72 w-full" />
          ) : !makes.length ? (
            <EmptyState compact title="No data yet" />
          ) : (
            <ul className="space-y-3.5">
              {makes.slice(0, 7).map((m, i) => (
                <li key={m.name}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-medium text-foreground">{m.name}</span>
                    <span className="tabular text-muted">{m.value}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${(m.value / makeMax) * 100}%`, background: colors.series[i % colors.series.length] }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel bodyClassName="">
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between sm:px-5">
          <Segmented
            label="Booking status"
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            options={STATUS_TABS}
          />
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search customer, phone, car or plate"
            className="w-full lg:w-80"
          />
        </div>

        {tableLoading && !bookings.length ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : tableError && !bookings.length ? (
          <ErrorState message={tableError} onRetry={loadTable} />
        ) : !bookings.length ? (
          <EmptyState
            icon={CalendarDays}
            title={debouncedSearch || status !== "all" ? "No bookings match" : "No bookings yet"}
            description={debouncedSearch || status !== "all" ? "Try another search or status." : "Bookings created by the transport manager will appear here."}
          />
        ) : (
          <div className={tableLoading ? "opacity-60 transition-opacity" : ""}>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Vehicle</th>
                    <th>Rental period</th>
                    <th className="text-right">Amount</th>
                    <th>Payment</th>
                    <th>Status</th>
                    <th className="w-10" aria-label="Open" />
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((b) => {
                    const v = vehicleOf(b);
                    const balance = Number(b.total_amount) - paidOf(b);
                    return (
                      <tr key={b.id} className="cursor-pointer" onClick={() => openBooking(b.id)}>
                        <td>
                          <p className="font-medium text-foreground">{customerName(b)}</p>
                          <p className="text-xs text-muted">
                            #{b.id.slice(0, 8).toUpperCase()} · {b.customer?.phone}
                          </p>
                        </td>
                        <td>
                          <p className="text-foreground">
                            {v?.make} {v?.model}
                          </p>
                          <p className="font-mono text-xs text-muted">{v?.license_plate}</p>
                        </td>
                        <td>
                          <p className="whitespace-nowrap text-foreground">
                            {formatDate(b.start_date, { day: "numeric", month: "short" })} – {formatDate(b.end_date)}
                          </p>
                          <p className="text-xs text-muted">{nights(b)} days</p>
                        </td>
                        <td className="text-right">
                          <p className="tabular font-medium text-foreground">{formatMoney(b.total_amount)}</p>
                          {balance > 0 && b.status !== "cancelled" && (
                            <p className="tabular text-xs text-danger-text">{formatMoney(balance)} due</p>
                          )}
                        </td>
                        <td>
                          <StatusBadge status={b.payment_status} />
                        </td>
                        <td>
                          <StatusBadge status={b.status} />
                        </td>
                        <td>
                          <span className="btn-icon size-8" aria-hidden>
                            {openingId === b.id ? (
                              <span className="size-3.5 animate-spin rounded-full border-2 border-muted border-t-transparent" />
                            ) : (
                              <ChevronRight className="size-4" />
                            )}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile list */}
            <ul className="divide-y divide-border md:hidden">
              {bookings.map((b) => {
                const v = vehicleOf(b);
                return (
                  <li key={b.id}>
                    <button type="button" onClick={() => openBooking(b.id)} className="w-full px-4 py-3.5 text-left active:bg-surface-muted">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{customerName(b)}</p>
                          <p className="truncate text-sm text-muted">
                            {v?.make} {v?.model} · <span className="font-mono">{v?.license_plate}</span>
                          </p>
                        </div>
                        <p className="tabular shrink-0 font-semibold text-foreground">{formatMoney(b.total_amount)}</p>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
                        <span>
                          {formatDate(b.start_date, { day: "numeric", month: "short" })} – {formatDate(b.end_date, { day: "numeric", month: "short" })}
                        </span>
                        <StatusBadge status={b.status} />
                        <StatusBadge status={b.payment_status} />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>

            <Pagination
              page={page}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              pageSize={PAGE_SIZE}
              onChange={setPage}
              noun="bookings"
            />
          </div>
        )}
      </Panel>

      {selectedBooking && (
        <BookingModal isOpen onClose={() => dispatch(setSelectedBooking(null))} booking={selectedBooking} />
      )}
    </div>
  );
}
