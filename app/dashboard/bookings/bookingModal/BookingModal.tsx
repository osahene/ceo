"use client";

import { CalendarDays, Car, CreditCard, Mail, MapPin, Phone, ShieldCheck, User } from "lucide-react";
import Modal from "@/app/components/ui/Modal";
import { StatusBadge } from "@/app/components/ui/Badge";
import { DetailRow } from "@/app/components/ui/Controls";
import { formatDate, formatMoney, formatNumber, titleCase } from "@/app/lib/format";
import type { Booking } from "@/app/lib/store/types/bookings";

function Section({ icon: Icon, title, children }: { icon: typeof User; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border p-4">
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
        <Icon className="size-4 text-muted" aria-hidden />
        {title}
      </h3>
      {children}
    </section>
  );
}

function days(start: string, end: string) {
  const d = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 86_400_000);
  return Math.max(1, d);
}

export default function BookingModal({
  isOpen,
  onClose,
  booking,
}: {
  isOpen: boolean;
  onClose: () => void;
  booking: Booking;
}) {
  const car = booking.car_details ?? booking.car;
  const total = Number(booking.total_amount || 0);
  const paid = booking.payment_status === "paid" ? total : Number(booking.amount_paid || 0);
  const balance = Math.max(0, total - paid);
  const customerName = `${booking.customer.first_name} ${booking.customer.last_name}`;

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="xl"
      title={
        <span className="flex flex-wrap items-center gap-2">
          Booking <span className="font-mono text-sm text-muted">#{booking.id.slice(0, 8).toUpperCase()}</span>
          <StatusBadge status={booking.status} />
        </span>
      }
      description={`Created ${formatDate(booking.created_at)} · ${booking.is_self_drive ? "Self-drive" : "With company driver"}`}
      footer={
        <>
          {booking.customer.phone && (
            <a href={`tel:${booking.customer.phone}`} className="btn btn-secondary">
              <Phone className="size-4" />
              Call customer
            </a>
          )}
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      {/* Payment summary */}
      <div className="mb-4 grid grid-cols-3 gap-3 rounded-xl bg-surface-muted p-4">
        <div>
          <p className="text-xs text-muted">Total</p>
          <p className="tabular mt-0.5 font-semibold text-foreground">{formatMoney(total)}</p>
        </div>
        <div>
          <p className="text-xs text-muted">Paid</p>
          <p className="tabular mt-0.5 font-semibold text-success-text">{formatMoney(paid)}</p>
        </div>
        <div>
          <p className="text-xs text-muted">Balance</p>
          <p className={`tabular mt-0.5 font-semibold ${balance > 0 ? "text-danger-text" : "text-foreground"}`}>{formatMoney(balance)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Section icon={CalendarDays} title="Rental">
          <dl className="divide-y divide-border">
            <DetailRow label="Period">
              {formatDate(booking.start_date)} – {formatDate(booking.end_date)}
            </DetailRow>
            <DetailRow label="Duration">{days(booking.start_date, booking.end_date)} days</DetailRow>
            <DetailRow label="Pickup">{booking.pickup_location || "—"}</DetailRow>
            <DetailRow label="Drop-off">{booking.dropoff_location || "—"}</DetailRow>
          </dl>
          {booking.special_requests && (
            <p className="mt-2 rounded-lg bg-surface-muted p-3 text-sm text-muted">&ldquo;{booking.special_requests}&rdquo;</p>
          )}
        </Section>

        <Section icon={CreditCard} title="Payment">
          <dl className="divide-y divide-border">
            <DetailRow label="Status">
              <StatusBadge status={booking.payment_status} />
            </DetailRow>
            <DetailRow label="Method">{titleCase(booking.payment_method) || "—"}</DetailRow>
            <DetailRow label="Amount paid">{formatMoney(paid)}</DetailRow>
            <DetailRow label="Outstanding">{formatMoney(balance)}</DetailRow>
          </dl>
        </Section>

        <Section icon={User} title="Customer">
          <p className="font-medium text-foreground">{customerName}</p>
          <ul className="mt-2 space-y-1.5 text-sm text-muted">
            {booking.customer.phone && (
              <li className="flex items-center gap-2">
                <Phone className="size-3.5" aria-hidden />
                <a href={`tel:${booking.customer.phone}`} className="hover:text-foreground">
                  {booking.customer.phone}
                </a>
              </li>
            )}
            {booking.customer.email && (
              <li className="flex items-center gap-2">
                <Mail className="size-3.5" aria-hidden />
                <a href={`mailto:${booking.customer.email}`} className="truncate hover:text-foreground">
                  {booking.customer.email}
                </a>
              </li>
            )}
            {booking.customer.address && (
              <li className="flex items-center gap-2">
                <MapPin className="size-3.5" aria-hidden />
                {booking.customer.address}
              </li>
            )}
          </ul>
          {(booking.customer.ghana_card_number || booking.customer.driver_license_number) && (
            <dl className="mt-3 divide-y divide-border border-t border-border">
              {booking.customer.ghana_card_number && <DetailRow label="Ghana Card">{booking.customer.ghana_card_number}</DetailRow>}
              {booking.customer.driver_license_number && (
                <DetailRow label="Driver's licence">
                  {booking.customer.driver_license_number}
                  {booking.customer.driver_license_expiry && (
                    <span className="block text-xs font-normal text-muted">
                      Expires {formatDate(String(booking.customer.driver_license_expiry))}
                    </span>
                  )}
                </DetailRow>
              )}
            </dl>
          )}
        </Section>

        <Section icon={Car} title="Vehicle">
          {car ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-foreground">
                    {car.make} {car.model}
                  </p>
                  <p className="text-sm text-muted">
                    {car.year}
                    {car.category ? ` · ${titleCase(car.category)}` : ""}
                  </p>
                </div>
                <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 font-mono text-xs text-foreground">
                  {car.license_plate}
                </span>
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-x-4 text-sm">
                <DetailRow label="Colour">{car.color || "—"}</DetailRow>
                <DetailRow label="Fuel">{titleCase(car.fuel_type) || "—"}</DetailRow>
                <DetailRow label="Gearbox">{titleCase(car.transmission) || "—"}</DetailRow>
                <DetailRow label="Mileage">{car.mileage != null ? `${formatNumber(car.mileage)} km` : "—"}</DetailRow>
              </dl>
            </>
          ) : (
            <p className="text-sm text-muted">Vehicle details unavailable.</p>
          )}
        </Section>

        <Section icon={ShieldCheck} title="Guarantor">
          {booking.guarantor ? (
            <>
              <p className="font-medium text-foreground">
                {booking.guarantor.first_name} {booking.guarantor.last_name}
                {booking.guarantor.relationship && (
                  <span className="ml-2 text-sm font-normal text-muted">({titleCase(booking.guarantor.relationship)})</span>
                )}
              </p>
              <ul className="mt-2 space-y-1.5 text-sm text-muted">
                {booking.guarantor.phone && (
                  <li className="flex items-center gap-2">
                    <Phone className="size-3.5" aria-hidden />
                    <a href={`tel:${booking.guarantor.phone}`} className="hover:text-foreground">
                      {booking.guarantor.phone}
                    </a>
                  </li>
                )}
                {booking.guarantor.address && (
                  <li className="flex items-center gap-2">
                    <MapPin className="size-3.5" aria-hidden />
                    {booking.guarantor.address}
                  </li>
                )}
                {booking.guarantor.occupation && <li>Occupation: {booking.guarantor.occupation}</li>}
              </ul>
            </>
          ) : (
            <p className="text-sm text-muted">No guarantor recorded for this booking.</p>
          )}
        </Section>
      </div>
    </Modal>
  );
}
