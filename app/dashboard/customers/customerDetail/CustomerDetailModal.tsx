"use client";

import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { CalendarDays, Check, Mail, MapPin, Phone, ShieldCheck, X } from "lucide-react";
import Modal from "@/app/components/ui/Modal";
import EmptyState from "@/app/components/ui/EmptyState";
import { Badge, StatusBadge } from "@/app/components/ui/Badge";
import { Avatar, DetailRow, Segmented, Skeleton } from "@/app/components/ui/Controls";
import type { AppDispatch, RootState } from "@/app/lib/store/store";
import { clearCustomerBookings, fetchCustomerById } from "@/app/lib/store/slices/customersSlice";
import { formatDate, formatMoney, titleCase } from "@/app/lib/format";

type Tab = "bookings" | "guarantors" | "profile";

function Pref({ label, on }: { label: string; on?: boolean }) {
  return (
    <div className="flex items-center justify-between py-2.5 text-sm">
      <span className="text-muted">{label}</span>
      {on ? <Check className="size-4 text-success-text" aria-label="Yes" /> : <X className="size-4 text-muted" aria-label="No" />}
    </div>
  );
}

export default function CustomerDetailModal({
  customerId,
  isOpen,
  onClose,
}: {
  customerId: string;
  isOpen: boolean;
  onClose: () => void;
}) {
  const dispatch = useDispatch<AppDispatch>();
  const { customerBookings, loading } = useSelector((s: RootState) => s.customers);
  const customer = useSelector((s: RootState) => s.customers.selectedCustomer);
  const [tab, setTab] = useState<Tab>("bookings");

  useEffect(() => {
    if (isOpen && customer?.id !== customerId) dispatch(fetchCustomerById(customerId));
  }, [isOpen, customerId, customer?.id, dispatch]);

  useEffect(() => {
    if (!isOpen) dispatch(clearCustomerBookings());
  }, [isOpen, dispatch]);

  const ready = customer && customer.id === customerId;
  const licenceExpired = customer?.driver_license_expiry_date && new Date(customer.driver_license_expiry_date) < new Date();
  const avg = customer && customer.total_bookings > 0 ? Number(customer.total_spent) / customer.total_bookings : 0;

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="xl"
      title={
        ready ? (
          <span className="flex items-center gap-3">
            <Avatar name={customer.full_name} />
            <span>
              <span className="block">{customer.full_name}</span>
              <span className="block text-xs font-normal text-muted">Customer since {formatDate(customer.created_at)}</span>
            </span>
          </span>
        ) : (
          "Customer"
        )
      }
      footer={
        <>
          {ready && customer.phone && (
            <a href={`tel:${customer.phone}`} className="btn btn-secondary">
              <Phone className="size-4" /> Call
            </a>
          )}
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      {!ready ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-48" />
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-surface-muted p-4 sm:grid-cols-4">
            {[
              ["Bookings", String(customer.total_bookings)],
              ["Total spent", formatMoney(customer.total_spent)],
              ["Avg. booking", formatMoney(avg)],
              ["Last booking", customer.last_booking ? formatDate(customer.last_booking) : "Never"],
            ].map(([label, value]) => (
              <div key={label}>
                <p className="text-xs text-muted">{label}</p>
                <p className="tabular mt-0.5 font-semibold text-foreground">{value}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented
              label="Customer sections"
              value={tab}
              onChange={setTab}
              options={[
                { value: "bookings", label: "Bookings", count: customerBookings.length },
                { value: "guarantors", label: "Guarantors", count: customer.guarantors?.length ?? 0 },
                { value: "profile", label: "Profile" },
              ]}
            />
            <div className="flex items-center gap-2">
              <StatusBadge status={customer.status} label={customer.status_display} />
              {customer.loyalty_tier && <Badge tone="info">{customer.loyalty_tier_display || titleCase(customer.loyalty_tier)}</Badge>}
            </div>
          </div>

          {tab === "bookings" &&
            (loading && !customerBookings.length ? (
              <Skeleton className="h-40" />
            ) : customerBookings.length ? (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Vehicle</th>
                      <th>Period</th>
                      <th className="text-right">Amount</th>
                      <th>Payment</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customerBookings.map((b) => (
                      <tr key={b.id}>
                        <td>
                          <p className="font-medium text-foreground">
                            {b.car_details ? `${b.car_details.make} ${b.car_details.model}` : "—"}
                          </p>
                          <p className="font-mono text-xs text-muted">{b.car_details?.license_plate}</p>
                        </td>
                        <td className="whitespace-nowrap text-muted">
                          {formatDate(b.start_date, { day: "numeric", month: "short" })} – {formatDate(b.end_date)}
                        </td>
                        <td className="tabular text-right">{formatMoney(b.total_amount)}</td>
                        <td>
                          <StatusBadge status={b.payment_status} label={b.payment_status_display} />
                          <p className="mt-1 text-xs text-muted">{b.payment_method_display}</p>
                        </td>
                        <td>
                          <StatusBadge status={b.status} label={b.status_display} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState compact icon={CalendarDays} title="No bookings yet" />
            ))}

          {tab === "guarantors" &&
            (customer.guarantors?.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {customer.guarantors.map((g) => (
                  <div key={g.id} className="rounded-xl border border-border p-4">
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 items-center justify-center rounded-full bg-success-soft text-success-text">
                        <ShieldCheck className="size-4" aria-hidden />
                      </span>
                      <div>
                        <p className="font-medium text-foreground">{g.full_name}</p>
                        <p className="text-xs text-muted">{titleCase(g.relationship) || "Guarantor"}</p>
                      </div>
                    </div>
                    <ul className="mt-3 space-y-1.5 text-sm text-muted">
                      {g.phone && (
                        <li className="flex items-center gap-2">
                          <Phone className="size-3.5" aria-hidden />
                          <a href={`tel:${g.phone}`} className="hover:text-foreground">
                            {g.phone}
                          </a>
                        </li>
                      )}
                      {g.email && (
                        <li className="flex items-center gap-2">
                          <Mail className="size-3.5" aria-hidden /> {g.email}
                        </li>
                      )}
                      {(g.address_city || g.address_region) && (
                        <li className="flex items-center gap-2">
                          <MapPin className="size-3.5" aria-hidden />
                          {[g.address_city, g.address_region].filter(Boolean).join(", ")}
                        </li>
                      )}
                    </ul>
                    <dl className="mt-3 divide-y divide-border border-t border-border">
                      <DetailRow label="Ghana Card">{g.ghana_card_id || "—"}</DetailRow>
                      {g.occupation && <DetailRow label="Occupation">{g.occupation}</DetailRow>}
                    </dl>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState compact icon={ShieldCheck} title="No guarantor on file" />
            ))}

          {tab === "profile" && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-border p-4">
                <h3 className="text-sm font-semibold text-foreground">Identity & contact</h3>
                <dl className="mt-1 divide-y divide-border">
                  <DetailRow label="Phone">{customer.phone}</DetailRow>
                  <DetailRow label="Email">{customer.email || "—"}</DetailRow>
                  <DetailRow label="Ghana Card">{customer.ghana_card_id || "—"}</DetailRow>
                  <DetailRow label="Occupation">{customer.occupation || "—"}</DetailRow>
                  <DetailRow label="Location">{[customer.address_city, customer.address_region].filter(Boolean).join(", ") || "—"}</DetailRow>
                  <DetailRow label="GPS address">{customer.gps_address || "—"}</DetailRow>
                </dl>
              </div>
              <div className="space-y-4">
                <div className="rounded-xl border border-border p-4">
                  <h3 className="text-sm font-semibold text-foreground">Driver&apos;s licence</h3>
                  <dl className="mt-1 divide-y divide-border">
                    <DetailRow label="Number">{customer.driver_license_id || "—"}</DetailRow>
                    <DetailRow label="Class">{customer.driver_license_class || "—"}</DetailRow>
                    <DetailRow label="Expires">
                      {customer.driver_license_expiry_date ? (
                        <span className={licenceExpired ? "text-danger-text" : "text-success-text"}>
                          {formatDate(customer.driver_license_expiry_date)}
                          {licenceExpired && " (expired)"}
                        </span>
                      ) : (
                        "—"
                      )}
                    </DetailRow>
                  </dl>
                </div>
                <div className="rounded-xl border border-border p-4">
                  <h3 className="text-sm font-semibold text-foreground">Contact preferences</h3>
                  <div className="divide-y divide-border">
                    <Pref label="Email" on={customer.communication_preferences?.email} />
                    <Pref label="SMS" on={customer.communication_preferences?.sms} />
                    <Pref label="Phone calls" on={customer.communication_preferences?.phone} />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
