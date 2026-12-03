"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import toast from "react-hot-toast";
import { Banknote, ChevronRight, Download, Mail, MessageSquare, Send, Star, UserCheck, Users } from "lucide-react";
import PageHeader from "@/app/components/ui/PageHeader";
import StatCard from "@/app/components/ui/StatCard";
import Panel from "@/app/components/ui/Panel";
import Modal from "@/app/components/ui/Modal";
import EmptyState, { ErrorState } from "@/app/components/ui/EmptyState";
import { Badge, StatusBadge } from "@/app/components/ui/Badge";
import { Avatar, SearchInput, Segmented, Skeleton } from "@/app/components/ui/Controls";
import CustomerDetailModal from "./customerDetail/CustomerDetailModal";
import type { AppDispatch, RootState } from "@/app/lib/store/store";
import {
  fetchCustomers,
  selectCustomersFilters,
  selectCustomersSearchTerm,
  selectFilteredCustomers,
  sendBulkMessage,
  setFilter,
  setSearchTerm,
} from "@/app/lib/store/slices/customersSlice";
import { downloadCsv } from "@/app/lib/hooks";
import { useOnDataSynced } from "@/app/lib/live";
import { formatDate, formatMoney, formatNumber, titleCase } from "@/app/lib/format";
import { isQueuedOfflineError } from "@/app/utils/axiosInstance";

const TEMPLATES = [
  "Thank you for renting with YOS Car Rentals. We look forward to serving you again!",
  "This month only: 10% off weekly rentals. Call us to book.",
  "New vehicles have joined our fleet. Call us to reserve yours.",
  "Reminder: please return your rental by 8:00 AM on the due date.",
];

const VIP = new Set(["gold", "platinum", "diamond"]);
const PAGE = 25;

export default function CustomersPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { customers, loading, error } = useSelector((s: RootState) => s.customers);
  const filtered = useSelector(selectFilteredCustomers);
  const filters = useSelector(selectCustomersFilters);
  const searchTerm = useSelector(selectCustomersSearchTerm);

  const [selected, setSelected] = useState<string[]>([]);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [channel, setChannel] = useState<"sms" | "email">("sms");
  const [sending, setSending] = useState(false);
  const [shown, setShown] = useState(PAGE);

  const load = useCallback(() => {
    void dispatch(fetchCustomers({}));
  }, [dispatch]);
  useEffect(load, [load]);
  useOnDataSynced(load);

  const stats = useMemo(() => {
    const active = customers.filter((c) => c.status === "active").length;
    const vip = customers.filter((c) => VIP.has(c.loyalty_tier)).length;
    const spent = customers.reduce((s, c) => s + (Number(c.total_spent) || 0), 0);
    const repeat = customers.filter((c) => Number(c.total_bookings) > 1).length;
    const monthAgo = Date.now() - 30 * 86_400_000;
    const newThisMonth = customers.filter((c) => c.created_at && new Date(c.created_at).getTime() >= monthAgo).length;
    return { active, vip, spent, repeat, newThisMonth };
  }, [customers]);

  const recipients = selected.length || filtered.length;
  const visible = filtered.slice(0, shown);
  const allVisibleSelected = visible.length > 0 && visible.every((c) => selected.includes(c.id));

  const toggleAll = () =>
    setSelected((s) => (allVisibleSelected ? s.filter((id) => !visible.some((c) => c.id === id)) : Array.from(new Set([...s, ...visible.map((c) => c.id)]))));
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const send = async () => {
    if (!message.trim()) return;
    setSending(true);
    try {
      await dispatch(
        sendBulkMessage({
          customerIds: selected.length ? selected : filtered.map((c) => c.id),
          message: message.trim(),
          type: channel,
        })
      ).unwrap();
      toast.success(`Message sent to ${recipients} customer${recipients === 1 ? "" : "s"}`);
      setComposeOpen(false);
      setMessage("");
      setSelected([]);
    } catch (err) {
      if (isQueuedOfflineError(err)) setComposeOpen(false);
      else toast.error(typeof err === "string" ? err : "The message couldn't be sent.");
    } finally {
      setSending(false);
    }
  };

  const exportCsv = () =>
    downloadCsv(
      `yos-customers-${new Date().toISOString().slice(0, 10)}.csv`,
      filtered.map((c) => ({
        Name: c.full_name,
        Phone: c.phone,
        Email: c.email,
        Bookings: c.total_bookings,
        "Total spent (GHS)": c.total_spent,
        "Last booking": c.last_booking ?? "",
        Tier: titleCase(c.loyalty_tier),
        Status: titleCase(c.status),
      }))
    );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Everyone who has rented from YOS, their value to the business and how to reach them."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={exportCsv} disabled={!filtered.length}>
              <Download className="size-4" />
              <span className="hidden sm:inline">Export</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setComposeOpen(true)} disabled={!customers.length}>
              <Send className="size-4" />
              Message {selected.length ? `${selected.length} selected` : "customers"}
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Customers" value={formatNumber(customers.length)} icon={Users} hint={`${stats.newThisMonth} joined in the last 30 days`} loading={loading && !customers.length} />
        <StatCard label="Active" value={formatNumber(stats.active)} icon={UserCheck} tone="success" hint={`${stats.repeat} repeat renters`} loading={loading && !customers.length} />
        <StatCard label="VIP (Gold+)" value={formatNumber(stats.vip)} icon={Star} tone="warning" loading={loading && !customers.length} />
        <StatCard
          label="Lifetime value"
          value={formatMoney(stats.spent)}
          icon={Banknote}
          tone="info"
          hint={customers.length ? `${formatMoney(stats.spent / customers.length)} per customer` : undefined}
          loading={loading && !customers.length}
        />
      </div>

      <Panel bodyClassName="">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            <Segmented
              label="Status"
              value={filters.status}
              onChange={(v) => dispatch(setFilter({ status: v }))}
              options={[
                { value: "all", label: "All" },
                { value: "active", label: "Active" },
                { value: "inactive", label: "Inactive" },
                { value: "blocked", label: "Blocked" },
              ]}
            />
            <select
              aria-label="Loyalty tier"
              value={filters.loyalty_tier}
              onChange={(e) => dispatch(setFilter({ loyalty_tier: e.target.value }))}
              className="input w-auto py-1.5"
            >
              <option value="all">All tiers</option>
              {["bronze", "silver", "gold", "platinum", "diamond"].map((t) => (
                <option key={t} value={t}>
                  {titleCase(t)}
                </option>
              ))}
            </select>
          </div>
          <SearchInput
            value={searchTerm}
            onChange={(v) => {
              dispatch(setSearchTerm(v));
              setShown(PAGE);
            }}
            placeholder="Search name, phone or email"
            className="w-full lg:w-80"
          />
        </div>

        {loading && !customers.length ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : error && !customers.length ? (
          <ErrorState message={error} onRetry={load} />
        ) : !filtered.length ? (
          <EmptyState
            icon={Users}
            title={customers.length ? "No customers match" : "No customers yet"}
            description={customers.length ? "Try a different search or filter." : "Customers are added when the transport manager records a booking."}
          />
        ) : (
          <>
            {selected.length > 0 && (
              <div className="flex items-center justify-between gap-3 border-b border-border bg-primary-soft px-4 py-2 text-sm sm:px-5">
                <span className="font-medium text-primary-text">{selected.length} selected</span>
                <button type="button" className="text-sm font-medium text-primary-text hover:underline" onClick={() => setSelected([])}>
                  Clear selection
                </button>
              </div>
            )}

            {/* Desktop */}
            <div className="hidden overflow-x-auto md:block">
              <table className="table-base">
                <thead>
                  <tr>
                    <th className="w-10">
                      <input type="checkbox" checked={allVisibleSelected} onChange={toggleAll} aria-label="Select all" className="size-4 accent-[var(--primary)]" />
                    </th>
                    <th>Customer</th>
                    <th>Contact</th>
                    <th className="text-right">Bookings</th>
                    <th className="text-right">Total spent</th>
                    <th>Last booking</th>
                    <th>Status</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {visible.map((c) => (
                    <tr key={c.id} className="cursor-pointer" onClick={() => setDetailId(c.id)}>
                      <td onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selected.includes(c.id)}
                          onChange={() => toggle(c.id)}
                          aria-label={`Select ${c.full_name}`}
                          className="size-4 accent-[var(--primary)]"
                        />
                      </td>
                      <td>
                        <div className="flex items-center gap-3">
                          <Avatar name={c.full_name} />
                          <div className="min-w-0">
                            <p className="flex items-center gap-2 font-medium text-foreground">
                              {c.full_name}
                              {VIP.has(c.loyalty_tier) && <Badge tone="warning">{c.loyalty_tier_display || titleCase(c.loyalty_tier)}</Badge>}
                            </p>
                            <p className="truncate text-xs text-muted">{c.occupation || c.address_city || "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <p className="text-foreground">{c.phone}</p>
                        <p className="max-w-52 truncate text-xs text-muted">{c.email}</p>
                      </td>
                      <td className="tabular text-right">{c.total_bookings}</td>
                      <td className="tabular text-right font-medium">{formatMoney(c.total_spent)}</td>
                      <td className="whitespace-nowrap text-muted">{c.last_booking ? formatDate(c.last_booking) : "Never"}</td>
                      <td>
                        <StatusBadge status={c.status} label={c.status_display} />
                      </td>
                      <td>
                        <ChevronRight className="size-4 text-muted" aria-hidden />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile */}
            <ul className="divide-y divide-border md:hidden">
              {visible.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={selected.includes(c.id)}
                    onChange={() => toggle(c.id)}
                    aria-label={`Select ${c.full_name}`}
                    className="size-4 shrink-0 accent-[var(--primary)]"
                  />
                  <button type="button" onClick={() => setDetailId(c.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <Avatar name={c.full_name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-foreground">{c.full_name}</p>
                      <p className="truncate text-xs text-muted">
                        {c.phone} · {c.total_bookings} bookings
                      </p>
                    </div>
                    <p className="tabular shrink-0 text-sm font-semibold text-foreground">{formatMoney(c.total_spent)}</p>
                  </button>
                </li>
              ))}
            </ul>

            <div className="flex flex-col items-center justify-between gap-2 border-t border-border px-4 py-3 text-sm text-muted sm:flex-row sm:px-5">
              <span>
                Showing <span className="tabular font-medium text-foreground">{visible.length}</span> of{" "}
                <span className="tabular font-medium text-foreground">{filtered.length}</span> customers
              </span>
              {visible.length < filtered.length && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShown((n) => n + PAGE)}>
                  Show more
                </button>
              )}
            </div>
          </>
        )}
      </Panel>

      {detailId && <CustomerDetailModal customerId={detailId} isOpen onClose={() => setDetailId(null)} />}

      <Modal
        open={composeOpen}
        onClose={() => !sending && setComposeOpen(false)}
        dismissible={!sending}
        title="Message customers"
        description={
          selected.length
            ? `Sending to ${selected.length} selected customer${selected.length === 1 ? "" : "s"}.`
            : `No one is selected, so this goes to all ${filtered.length} customers in the current list.`
        }
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setComposeOpen(false)} disabled={sending}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={send} disabled={sending || !message.trim()}>
              <Send className="size-4" />
              {sending ? "Sending…" : `Send to ${recipients}`}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Channel">
            {(
              [
                ["sms", "SMS", MessageSquare],
                ["email", "Email", Mail],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={channel === value}
                onClick={() => setChannel(value)}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium ${
                  channel === value ? "border-primary bg-primary-soft text-primary-text" : "border-border text-muted hover:text-foreground"
                }`}
              >
                <Icon className="size-4" /> {label}
              </button>
            ))}
          </div>
          <div>
            <label htmlFor="bulk-message" className="label">
              Message
            </label>
            <textarea id="bulk-message" rows={5} className="input resize-none" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Type your message…" />
            <p className="hint flex justify-between">
              <span>{message.length} characters</span>
              {channel === "sms" && <span>{Math.max(1, Math.ceil(message.length / 160))} SMS each</span>}
            </p>
          </div>
          <div>
            <p className="label">Templates</p>
            <div className="flex flex-wrap gap-2">
              {TEMPLATES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setMessage(t)}
                  className="rounded-lg border border-border px-2.5 py-1.5 text-left text-xs text-muted hover:bg-surface-muted hover:text-foreground"
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
