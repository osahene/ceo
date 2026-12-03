"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  BadgeCheck,
  CarFront,
  CircleCheck,
  CirclePause,
  Download,
  Eye,
  MoreHorizontal,
  Pencil,
  Trash2,
  UserPlus,
  Users,
  UserX,
  Wallet,
} from "lucide-react";
import PageHeader from "@/app/components/ui/PageHeader";
import StatCard from "@/app/components/ui/StatCard";
import Panel from "@/app/components/ui/Panel";
import EmptyState, { ErrorState } from "@/app/components/ui/EmptyState";
import { Badge, StatusBadge } from "@/app/components/ui/Badge";
import { Avatar, SearchInput, Segmented, Skeleton } from "@/app/components/ui/Controls";
import Popover from "@/app/components/shell/Popover";
import {
  deleteStaff,
  fetchDriverPerformance,
  fetchStaff,
  fetchStaffById,
  fetchStaffDashboardMetrics,
  reactivateStaff,
  selectDriverPerformance,
  selectFilteredStaff,
  selectStaffFilters,
  selectStaffSearchTerm,
  setFilter,
  setSearchTerm,
  setSelectedStaff,
  suspendStaff,
  terminateStaff,
} from "@/app/lib/store/slices/staffSlice";
import type { AppDispatch, RootState } from "@/app/lib/store/store";
import type { Staff } from "@/app/lib/store/types/staff";
import { downloadCsv } from "@/app/lib/hooks";
import { useOnDataSynced } from "@/app/lib/live";
import { useChartColors } from "@/app/lib/charts";
import { formatDate, formatMoney, formatNumber, titleCase } from "@/app/lib/format";
import AddStaffModal from "./component/AddStaffModal";
import EditStaffModal from "./component/EditStaffModal";
import StaffDetailsModal from "./component/StaffDetailsModel";
import ActionConfirmationModal from "./component/ActionConfirmationModal";
import { ROLE_OPTIONS, SIGN_IN_ROLES } from "./component/StaffFormModal";

type Action = "suspend" | "terminate" | "delete" | "reactivate";
type View = "team" | "drivers";

function Distribution({ title, rows }: { title: string; rows: { name: string; value: number }[] }) {
  const colors = useChartColors();
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <Panel title={title}>
      {rows.length ? (
        <ul className="space-y-3">
          {rows.map((r, i) => (
            <li key={r.name}>
              <div className="mb-1 flex justify-between text-sm">
                <span className="text-foreground">{r.name}</span>
                <span className="tabular text-muted">{r.value}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                <div className="h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: colors.series[i % colors.series.length] }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState compact title="No data yet" />
      )}
    </Panel>
  );
}

export default function StaffPage() {
  const dispatch = useDispatch<AppDispatch>();
  const allStaff = useSelector((s: RootState) => s.staff.staff);
  const staff = useSelector(selectFilteredStaff);
  const drivers = useSelector(selectDriverPerformance);
  const filters = useSelector(selectStaffFilters);
  const searchTerm = useSelector(selectStaffSearchTerm);
  const selectedStaff = useSelector((s: RootState) => s.staff.selectedStaff);
  const { loading, error } = useSelector((s: RootState) => s.staff);

  const [view, setView] = useState<View>("team");
  const [showAdd, setShowAdd] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [action, setAction] = useState<{ type: Action; staff: Staff } | null>(null);
  const [reason, setReason] = useState("");

  const load = useCallback(() => {
    void dispatch(fetchStaff({}));
    void dispatch(fetchStaffDashboardMetrics());
    void dispatch(fetchDriverPerformance());
  }, [dispatch]);
  useEffect(load, [load]);
  useOnDataSynced(load);

  const stats = useMemo(() => {
    const active = allStaff.filter((s) => s.status === "active");
    return {
      total: allStaff.length,
      active: active.length,
      suspended: allStaff.filter((s) => s.status === "suspended").length,
      drivers: active.filter((s) => s.role === "driver").length,
      payroll: active.reduce((sum, s) => sum + (Number(s.salary) || 0), 0),
      roles: Object.entries(
        allStaff.reduce<Record<string, number>>((acc, s) => ((acc[s.role_display || titleCase(s.role)] = (acc[s.role_display || titleCase(s.role)] ?? 0) + 1), acc), {})
      )
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value),
      departments: Object.entries(
        allStaff.reduce<Record<string, number>>((acc, s) => ((acc[s.department || "Unassigned"] = (acc[s.department || "Unassigned"] ?? 0) + 1), acc), {})
      )
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value),
    };
  }, [allStaff]);

  const departments = useMemo(() => Array.from(new Set(allStaff.map((s) => s.department).filter(Boolean))).sort(), [allStaff]);

  const open = async (s: Staff, then: "details" | "edit") => {
    const res = await dispatch(fetchStaffById(s.id));
    if (!fetchStaffById.fulfilled.match(res)) dispatch(setSelectedStaff(s)); // offline: fall back to list data
    if (then === "details") setShowDetails(true);
    else setShowEdit(true);
  };

  const runAction = async () => {
    if (!action) return;
    const { type, staff: s } = action;
    if (type === "suspend") await dispatch(suspendStaff(s.id));
    if (type === "reactivate") await dispatch(reactivateStaff(s.id));
    if (type === "delete") await dispatch(deleteStaff(s.id));
    if (type === "terminate")
      await dispatch(terminateStaff({ id: s.id, data: { termination_date: new Date().toISOString().slice(0, 10), reason } }));
    setAction(null);
    setReason("");
    load();
  };

  const exportCsv = () =>
    downloadCsv(
      `yos-staff-${new Date().toISOString().slice(0, 10)}.csv`,
      staff.map((s) => ({
        "Employee ID": s.employee_id,
        Name: s.name,
        Role: s.role_display || titleCase(s.role),
        Department: s.department,
        Phone: s.phone,
        Email: s.email,
        "Salary (GHS)": s.salary,
        Started: s.hire_date,
        Status: titleCase(s.status),
      }))
    );

  const ActionsMenu = ({ s }: { s: Staff }) => (
    <Popover
      label={`Actions for ${s.name}`}
      width="w-48"
      trigger={({ toggle, open: isOpen }) => (
        <button type="button" className="btn-icon" onClick={(e) => (e.stopPropagation(), toggle())} aria-expanded={isOpen} aria-label="More actions">
          <MoreHorizontal className="size-4" />
        </button>
      )}
    >
      {(close) => {
        const item = (label: string, Icon: typeof Eye, onClick: () => void, danger = false) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              close();
              onClick();
            }}
            className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm ${
              danger ? "text-danger-text hover:bg-danger-soft" : "text-foreground hover:bg-surface-muted"
            }`}
          >
            <Icon className={`size-4 ${danger ? "" : "text-muted"}`} /> {label}
          </button>
        );
        return (
          <div className="p-1.5">
            {item("View profile", Eye, () => open(s, "details"))}
            {item("Edit details", Pencil, () => open(s, "edit"))}
            <div className="my-1 h-px bg-border" />
            {s.status === "suspended" || s.status === "inactive"
              ? item("Reactivate", CircleCheck, () => setAction({ type: "reactivate", staff: s }))
              : s.status !== "terminated" && item("Suspend", CirclePause, () => setAction({ type: "suspend", staff: s }))}
            {s.status !== "terminated" && item("Terminate", UserX, () => setAction({ type: "terminate", staff: s }), true)}
            {item("Delete record", Trash2, () => setAction({ type: "delete", staff: s }), true)}
          </div>
        );
      }}
    </Popover>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff"
        description="The transport team, their roles, performance and payroll."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={exportCsv} disabled={!staff.length}>
              <Download className="size-4" />
              <span className="hidden sm:inline">Export</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setShowAdd(true)}>
              <UserPlus className="size-4" />
              Add staff
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Team members" value={formatNumber(stats.total)} icon={Users} hint={`${stats.suspended} suspended`} loading={loading && !allStaff.length} />
        <StatCard label="Active" value={formatNumber(stats.active)} icon={BadgeCheck} tone="success" loading={loading && !allStaff.length} />
        <StatCard label="Active drivers" value={formatNumber(stats.drivers)} icon={CarFront} tone="info" loading={loading && !allStaff.length} />
        <StatCard label="Monthly payroll" value={formatMoney(stats.payroll)} icon={Wallet} tone="warning" hint="Active staff, basic salary" loading={loading && !allStaff.length} />
      </div>

      <Segmented
        label="Staff view"
        value={view}
        onChange={setView}
        options={[
          { value: "team", label: "Team", count: allStaff.length },
          { value: "drivers", label: "Driver performance", count: drivers.length },
        ]}
      />

      {view === "team" ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
          <Panel className="xl:col-span-3" bodyClassName="">
            <div className="flex flex-col gap-3 border-b border-border p-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap gap-2">
                <Segmented
                  label="Status"
                  value={filters.status}
                  onChange={(v) => dispatch(setFilter({ status: v }))}
                  options={[
                    { value: "all", label: "All" },
                    { value: "active", label: "Active" },
                    { value: "suspended", label: "Suspended" },
                    { value: "terminated", label: "Terminated" },
                  ]}
                />
                <select aria-label="Role" className="input w-auto py-1.5" value={filters.role} onChange={(e) => dispatch(setFilter({ role: e.target.value }))}>
                  <option value="all">All roles</option>
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
                {departments.length > 1 && (
                  <select aria-label="Department" className="input w-auto py-1.5" value={filters.department} onChange={(e) => dispatch(setFilter({ department: e.target.value }))}>
                    <option value="all">All departments</option>
                    {departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <SearchInput value={searchTerm} onChange={(v) => dispatch(setSearchTerm(v))} placeholder="Search name, phone or ID" className="w-full lg:w-64" />
            </div>

            {loading && !allStaff.length ? (
              <div className="space-y-3 p-5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-12" />
                ))}
              </div>
            ) : error && !allStaff.length ? (
              <ErrorState message={error} onRetry={load} />
            ) : !staff.length ? (
              <EmptyState
                icon={Users}
                title={allStaff.length ? "No staff match" : "No staff yet"}
                description={allStaff.length ? "Try different filters." : "Add the first member of the team."}
              />
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="table-base">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Role</th>
                        <th>Contact</th>
                        <th className="text-right">Salary</th>
                        <th>Started</th>
                        <th>Status</th>
                        <th className="w-10" />
                      </tr>
                    </thead>
                    <tbody>
                      {staff.map((s) => (
                        <tr key={s.id} className="cursor-pointer" onClick={() => open(s, "details")}>
                          <td>
                            <div className="flex items-center gap-3">
                              <Avatar name={s.name} />
                              <div>
                                <p className="font-medium text-foreground">{s.name}</p>
                                <p className="text-xs text-muted">
                                  {s.employee_id}
                                  {s.role === "driver" && s.completed_bookings ? ` · ${s.completed_bookings} trips` : ""}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge tone={s.role === "driver" ? "primary" : s.role === "manager" ? "info" : "neutral"}>{s.role_display || titleCase(s.role)}</Badge>
                              {SIGN_IN_ROLES.has(s.role) && s.status === "active" && (
                                <Badge tone="success" dot>
                                  App access
                                </Badge>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-muted">{s.department || "—"}</p>
                          </td>
                          <td>
                            <p>{s.phone}</p>
                            <p className="max-w-48 truncate text-xs text-muted">{s.email}</p>
                          </td>
                          <td className="tabular text-right">{formatMoney(s.salary)}</td>
                          <td className="whitespace-nowrap text-muted">{formatDate(s.hire_date)}</td>
                          <td>
                            <StatusBadge status={s.status} label={s.status_display} />
                          </td>
                          <td>
                            <ActionsMenu s={s} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="divide-y divide-border md:hidden">
                  {staff.map((s) => (
                    <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                      <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => open(s, "details")}>
                        <Avatar name={s.name} />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{s.name}</p>
                          <p className="truncate text-xs text-muted">
                            {s.role_display || titleCase(s.role)} · {s.phone}
                          </p>
                        </div>
                      </button>
                      <StatusBadge status={s.status} label={s.status_display} />
                      <ActionsMenu s={s} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Panel>

          <div className="space-y-6">
            <Distribution title="By role" rows={stats.roles} />
            <Distribution title="By department" rows={stats.departments} />
          </div>
        </div>
      ) : (
        <Panel title="Driver performance" description="Ranked by completed trips" bodyClassName="">
          {!drivers.length ? (
            <EmptyState compact icon={CarFront} title="No driver activity yet" description="Drivers assigned to bookings will appear here." />
          ) : (
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Driver</th>
                    <th className="text-right">Trips</th>
                    <th className="w-56">Completion</th>
                    <th className="text-right">Revenue handled</th>
                    <th className="text-right">Per trip</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {[...drivers]
                    .sort((a, b) => b.completed_bookings - a.completed_bookings)
                    .map((d) => {
                      const s = allStaff.find((x) => x.id === d.driver_id);
                      return (
                        <tr key={d.driver_id} className={s ? "cursor-pointer" : ""} onClick={() => s && open(s, "details")}>
                          <td>
                            <div className="flex items-center gap-3">
                              <Avatar name={d.driver_name} size="sm" />
                              <span className="font-medium text-foreground">{d.driver_name}</span>
                            </div>
                          </td>
                          <td className="tabular text-right">
                            {d.completed_bookings}
                            <span className="text-muted"> / {d.total_bookings}</span>
                          </td>
                          <td>
                            <div className="flex items-center gap-2">
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted">
                                <div
                                  className={`h-full rounded-full ${d.completion_rate >= 80 ? "bg-success" : d.completion_rate >= 50 ? "bg-warning" : "bg-danger"}`}
                                  style={{ width: `${Math.min(100, d.completion_rate)}%` }}
                                />
                              </div>
                              <span className="tabular w-12 text-right text-xs text-muted">{d.completion_rate.toFixed(0)}%</span>
                            </div>
                          </td>
                          <td className="tabular text-right">{formatMoney(d.total_revenue)}</td>
                          <td className="tabular text-right text-muted">
                            {d.completed_bookings ? formatMoney(d.total_revenue / d.completed_bookings) : "—"}
                          </td>
                          <td>
                            <StatusBadge status={d.status} />
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      <AddStaffModal
        isOpen={showAdd}
        onClose={() => setShowAdd(false)}
        onSuccess={() => {
          setShowAdd(false);
          load();
        }}
      />

      {selectedStaff && (
        <StaffDetailsModal
          key={selectedStaff.id}
          isOpen={showDetails}
          staff={selectedStaff}
          onClose={() => {
            setShowDetails(false);
            dispatch(setSelectedStaff(null));
          }}
          onEdit={() => {
            setShowDetails(false);
            setShowEdit(true);
          }}
        />
      )}

      <EditStaffModal
        isOpen={showEdit}
        onClose={() => {
          setShowEdit(false);
          dispatch(setSelectedStaff(null));
        }}
        onSuccess={load}
      />

      {action && (
        <ActionConfirmationModal
          isOpen
          actionType={action.type}
          staffName={action.staff.name}
          reason={reason}
          onReasonChange={setReason}
          onClose={() => {
            setAction(null);
            setReason("");
          }}
          onConfirm={runAction}
        />
      )}
    </div>
  );
}
