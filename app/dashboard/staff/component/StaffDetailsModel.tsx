"use client";

import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { CalendarDays, Mail, Phone, Wallet } from "lucide-react";
import Modal from "@/app/components/ui/Modal";
import EmptyState from "@/app/components/ui/EmptyState";
import { Badge, StatusBadge } from "@/app/components/ui/Badge";
import { Avatar, DetailRow, Segmented, Skeleton } from "@/app/components/ui/Controls";
import { fetchStaffBookings, fetchStaffSalaryHistory } from "@/app/lib/store/slices/staffSlice";
import type { AppDispatch } from "@/app/lib/store/store";
import type { DriverBooking, SalaryPayment, Staff } from "@/app/lib/store/types/staff";
import { formatDate, formatMoney, titleCase } from "@/app/lib/format";

type Tab = "profile" | "bookings" | "salary";

export default function StaffDetailsModal({
  isOpen,
  onClose,
  staff,
  onEdit,
}: {
  isOpen: boolean;
  onClose: () => void;
  staff: Staff;
  onEdit?: () => void;
}) {
  const dispatch = useDispatch<AppDispatch>();
  const [tab, setTab] = useState<Tab>("profile");
  const [bookings, setBookings] = useState<DriverBooking[] | null>(null);
  const [salary, setSalary] = useState<SalaryPayment[] | null>(null);
  const isDriver = staff.role === "driver";

  useEffect(() => {
    if (!isOpen) return;
    if (tab === "bookings" && isDriver && bookings === null) {
      dispatch(fetchStaffBookings({ id: staff.id })).then((r) => {
        const p = r.payload as { results?: DriverBooking[] } | DriverBooking[] | undefined;
        setBookings(fetchStaffBookings.fulfilled.match(r) ? (Array.isArray(p) ? p : p?.results ?? []) : []);
      });
    }
    if (tab === "salary" && salary === null) {
      dispatch(fetchStaffSalaryHistory({ id: staff.id })).then((r) => {
        const p = r.payload as { results?: SalaryPayment[] } | SalaryPayment[] | undefined;
        setSalary(fetchStaffSalaryHistory.fulfilled.match(r) ? (Array.isArray(p) ? p : p?.results ?? []) : []);
      });
    }
  }, [isOpen, tab, isDriver, staff.id, bookings, salary, dispatch]);

  const paidTotal = (salary ?? []).filter((s) => s.is_paid).reduce((sum, s) => sum + Number(s.net_salary || 0), 0);

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="xl"
      title={
        <span className="flex items-center gap-3">
          <Avatar name={staff.name} />
          <span>
            <span className="flex items-center gap-2">
              {staff.name}
              <StatusBadge status={staff.status} label={staff.status_display} />
            </span>
            <span className="block text-xs font-normal text-muted">
              {staff.role_display || titleCase(staff.role)} · {staff.department || "No department"} · ID {staff.employee_id}
            </span>
          </span>
        </span>
      }
      footer={
        <>
          {onEdit && (
            <button type="button" className="btn btn-secondary" onClick={onEdit}>
              Edit details
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 rounded-xl bg-surface-muted p-4 sm:grid-cols-4">
          {[
            ["Monthly salary", formatMoney(staff.salary)],
            ["Started", formatDate(staff.hire_date)],
            ["Employment", staff.employment_type_display || titleCase(staff.employment_type)],
            isDriver ? ["Trips completed", String(staff.completed_bookings ?? 0)] : ["Shift", staff.shift_display || titleCase(staff.shift)],
          ].map(([label, value]) => (
            <div key={label}>
              <p className="text-xs text-muted">{label}</p>
              <p className="tabular mt-0.5 font-semibold text-foreground">{value}</p>
            </div>
          ))}
        </div>

        <Segmented
          label="Staff sections"
          value={tab}
          onChange={setTab}
          options={[
            { value: "profile", label: "Profile" },
            ...(isDriver ? [{ value: "bookings" as Tab, label: "Trips" }] : []),
            { value: "salary", label: "Payroll" },
          ]}
        />

        {tab === "profile" && (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-border p-4">
              <h3 className="text-sm font-semibold text-foreground">Contact</h3>
              <ul className="mt-2 space-y-2 text-sm text-muted">
                <li className="flex items-center gap-2">
                  <Phone className="size-3.5" aria-hidden />
                  <a href={`tel:${staff.phone}`} className="hover:text-foreground">
                    {staff.phone}
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="size-3.5" aria-hidden />
                  <a href={`mailto:${staff.email}`} className="truncate hover:text-foreground">
                    {staff.email}
                  </a>
                </li>
              </ul>
              {isDriver && (
                <dl className="mt-3 divide-y divide-border border-t border-border">
                  <DetailRow label="Licence">{staff.driver_license_id || "—"}</DetailRow>
                  <DetailRow label="Class">{staff.driver_license_class || "—"}</DetailRow>
                </dl>
              )}
            </div>
            <div className="rounded-xl border border-border p-4">
              <h3 className="text-sm font-semibold text-foreground">Payment details</h3>
              <dl className="mt-1 divide-y divide-border">
                <DetailRow label="Bank / provider">{staff.bank_name || "—"}</DetailRow>
                <DetailRow label="Account">{staff.account_number || "—"}</DetailRow>
                <DetailRow label="Account name">{staff.account_name || "—"}</DetailRow>
                {staff.termination_date && <DetailRow label="Terminated">{formatDate(staff.termination_date)}</DetailRow>}
              </dl>
            </div>
          </div>
        )}

        {tab === "bookings" &&
          (bookings === null ? (
            <Skeleton className="h-40" />
          ) : bookings.length ? (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Vehicle</th>
                    <th>Period</th>
                    <th className="text-right">Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((b) => (
                    <tr key={b.id}>
                      <td className="font-medium">{b.customer_name}</td>
                      <td>
                        {b.car_details?.make} {b.car_details?.model}
                        <span className="block font-mono text-xs text-muted">{b.car_details?.license_plate}</span>
                      </td>
                      <td className="whitespace-nowrap text-muted">
                        {formatDate(b.start_date, { day: "numeric", month: "short" })} – {formatDate(b.end_date)}
                      </td>
                      <td className="tabular text-right">{formatMoney(b.total_amount)}</td>
                      <td>
                        <StatusBadge status={b.status} label={b.status_display} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState compact icon={CalendarDays} title="No trips assigned yet" />
          ))}

        {tab === "salary" &&
          (salary === null ? (
            <Skeleton className="h-40" />
          ) : salary.length ? (
            <>
              <p className="text-sm text-muted">
                Total paid: <span className="tabular font-semibold text-foreground">{formatMoney(paidTotal)}</span>
              </p>
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th className="text-right">Basic</th>
                      <th className="text-right">Overtime + bonus</th>
                      <th className="text-right">Deductions</th>
                      <th className="text-right">Net</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {salary.map((p) => (
                      <tr key={p.id}>
                        <td className="whitespace-nowrap">{formatDate(p.month, { month: "long", year: "numeric" })}</td>
                        <td className="tabular text-right">{formatMoney(p.basic_salary)}</td>
                        <td className="tabular text-right">{formatMoney(Number(p.overtime || 0) + Number(p.bonuses || 0))}</td>
                        <td className="tabular text-right">{formatMoney(p.deductions)}</td>
                        <td className="tabular text-right font-semibold">{formatMoney(p.net_salary)}</td>
                        <td>
                          {p.is_paid ? (
                            <Badge tone="success" dot>
                              Paid {p.payment_date ? formatDate(p.payment_date, { day: "numeric", month: "short" }) : ""}
                            </Badge>
                          ) : (
                            <Badge tone="warning" dot>
                              Unpaid
                            </Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <EmptyState compact icon={Wallet} title="No payroll records yet" />
          ))}
      </div>
    </Modal>
  );
}
