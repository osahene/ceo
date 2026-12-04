"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ArrowLeft, BookOpen, Plus, Trash2 } from "lucide-react";
import apiService from "@/app/utils/APIPaths";
import PageHeader from "@/app/components/ui/PageHeader";
import Panel from "@/app/components/ui/Panel";
import Modal, { ConfirmDialog } from "@/app/components/ui/Modal";
import EmptyState, { ErrorState } from "@/app/components/ui/EmptyState";
import { Badge, type Tone } from "@/app/components/ui/Badge";
import { Field, Skeleton } from "@/app/components/ui/Controls";
import { apiErrorMessage } from "@/app/lib/errors";
import { formatDate, formatMoney } from "@/app/lib/format";

type Category = { value: string; label: string; group: string };
type Entry = {
  id: string;
  date: string;
  category: string;
  category_display: string;
  group: string;
  amount: string;
  description: string;
  reference: string;
  car: string | null;
  car_label: string | null;
};
type CarOption = { id: string; make: string; model: string; license_plate: string };

/** How each ledger group is described to the CEO (and which way the money moves). */
const GROUPS: Record<string, { title: string; tone: Tone; help: string }> = {
  equity_in: { title: "Financing", tone: "info", help: "Money the owner puts into the business." },
  equity_out: { title: "Financing", tone: "info", help: "Money the owner takes out." },
  loan_in: { title: "Financing", tone: "info", help: "Loan money received." },
  loan_out: { title: "Financing", tone: "info", help: "Principal repaid (interest is a separate expense)." },
  tax_vat_paid: { title: "Tax paid", tone: "warning", help: "Settles the VAT/levies owed; not an expense." },
  tax_income_paid: { title: "Tax paid", tone: "warning", help: "Settles income tax owed; not an expense." },
  payroll_paid: { title: "Tax paid", tone: "warning", help: "Settles PAYE/SSNIT deducted from salaries." },
  expense: { title: "Running costs", tone: "danger", help: "Day-to-day costs not captured elsewhere." },
  interest: { title: "Running costs", tone: "danger", help: "Interest on loans." },
  income: { title: "Other income", tone: "success", help: "Income other than rentals." },
};
const SECTION_ORDER = ["Financing", "Tax paid", "Running costs", "Other income"];

const today = () => new Date().toLocaleDateString("en-CA");
const yearStart = () => `${new Date().getFullYear()}-01-01`;

function AddEntryModal({ categories, cars, onClose, onSaved }: { categories: Category[]; cars: CarOption[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ date: today(), category: "", amount: "", description: "", reference: "", car: "" });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const chosen = categories.find((c) => c.value === f.category);

  const sections = SECTION_ORDER.map((title) => ({ title, items: categories.filter((c) => GROUPS[c.group]?.title === title) }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiService.createLedgerEntry({
        date: f.date,
        category: f.category,
        amount: f.amount,
        description: f.description.trim(),
        reference: f.reference.trim(),
        car: f.car || null,
      });
      toast.success("Entry recorded");
      onSaved();
      onClose();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Record an entry"
      description="Rentals, payments, maintenance, insurance and payroll are recorded automatically. Use this for everything else."
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="ledger-entry" className="btn btn-primary" disabled={busy || !f.category || !(Number(f.amount) > 0)}>
            {busy ? "Saving…" : "Save"}
          </button>
        </>
      }
    >
      <form id="ledger-entry" onSubmit={submit} className="space-y-4">
        <Field label="What is it" htmlFor="le-cat" required hint={chosen ? GROUPS[chosen.group]?.help : undefined}>
          <select id="le-cat" className="input" required value={f.category} onChange={set("category")}>
            <option value="">Choose…</option>
            {sections.map((s) => (
              <optgroup key={s.title} label={s.title}>
                {s.items.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" htmlFor="le-date" required>
            <input id="le-date" type="date" className="input" required max={today()} value={f.date} onChange={set("date")} />
          </Field>
          <Field label="Amount (GH₵)" htmlFor="le-amt" required>
            <input id="le-amt" type="number" min="0.01" step="0.01" className="input" required value={f.amount} onChange={set("amount")} />
          </Field>
        </div>
        <Field label="Description" htmlFor="le-desc">
          <input id="le-desc" className="input" maxLength={255} value={f.description} onChange={set("description")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Receipt / reference" htmlFor="le-ref">
            <input id="le-ref" className="input" maxLength={100} value={f.reference} onChange={set("reference")} />
          </Field>
          <Field label="Car (optional)" htmlFor="le-car" hint="Link fuel, licences or fines to a car.">
            <select id="le-car" className="input" value={f.car} onChange={set("car")}>
              <option value="">None</option>
              {cars.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.make} {c.model} ({c.license_plate})
                </option>
              ))}
            </select>
          </Field>
        </div>
      </form>
    </Modal>
  );
}

export default function LedgerPage() {
  const [start, setStart] = useState(yearStart());
  const [end, setEnd] = useState(today());
  const [entries, setEntries] = useState<Entry[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [cars, setCars] = useState<CarOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Entry | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiService.fetchLedger({ start, end });
      setEntries(res.data.results);
      setCategories(res.data.categories);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [start, end]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    apiService
      .fetchCars({ page: 1 })
      .then((res) => setCars(Array.isArray(res.data) ? res.data : (res.data.results ?? [])))
      .catch(() => setCars([]));
  }, []);

  const totals = useMemo(() => {
    const t = new Map<string, number>();
    for (const e of entries) {
      const title = GROUPS[e.group]?.title ?? "Other";
      t.set(title, (t.get(title) ?? 0) + Number(e.amount));
    }
    return t;
  }, [entries]);

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    try {
      await apiService.deleteLedgerEntry(deleting.id);
      toast.success("Entry deleted");
      setDeleting(null);
      void load();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ledger"
        description="Owner's capital, loans, running costs, tax payments and other income - the parts of the books the system can't see on its own."
        actions={
          <>
            <Link href="/dashboard/reports" className="btn btn-secondary">
              <ArrowLeft className="size-4" />
              Reports
            </Link>
            <button type="button" className="btn btn-primary" onClick={() => setAdding(true)} disabled={!categories.length}>
              <Plus className="size-4" />
              Record entry
            </button>
          </>
        }
      />

      <div className="card flex flex-wrap items-end gap-3 p-3">
        <Field label="From" htmlFor="lg-start">
          <input id="lg-start" type="date" className="input py-1.5" value={start} max={end} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="To" htmlFor="lg-end">
          <input id="lg-end" type="date" className="input py-1.5" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-4 text-sm sm:ml-auto">
          {SECTION_ORDER.filter((s) => totals.has(s)).map((s) => (
            <div key={s}>
              <p className="text-xs text-muted">{s}</p>
              <p className="tabular font-semibold text-foreground">{formatMoney(totals.get(s))}</p>
            </div>
          ))}
        </div>
      </div>

      <Panel bodyClassName="">
        {loading && !entries.length ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : !entries.length ? (
          <EmptyState
            icon={BookOpen}
            title="No entries in this period"
            description="Start with the owner's capital (the money and cars put into the business), then loans and monthly running costs such as rent and utilities."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Entry</th>
                  <th>Details</th>
                  <th className="text-right">Amount</th>
                  <th className="w-12" />
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => {
                  const g = GROUPS[e.group];
                  return (
                    <tr key={e.id}>
                      <td className="whitespace-nowrap">{formatDate(e.date)}</td>
                      <td>
                        <p className="text-foreground">{e.category_display}</p>
                        <Badge tone={g?.tone ?? "neutral"}>{g?.title ?? e.group}</Badge>
                      </td>
                      <td className="text-sm text-muted">
                        {e.description}
                        {e.reference && <span className="block font-mono text-xs">Ref {e.reference}</span>}
                        {e.car_label && <span className="block text-xs">{e.car_label}</span>}
                      </td>
                      <td className="tabular text-right font-medium">{formatMoney(e.amount)}</td>
                      <td>
                        <button type="button" className="btn btn-ghost btn-sm" aria-label="Delete entry" onClick={() => setDeleting(e)}>
                          <Trash2 className="size-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {adding && <AddEntryModal categories={categories} cars={cars} onClose={() => setAdding(false)} onSaved={load} />}
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        busy={busy}
        title="Delete this entry?"
        message={deleting ? `${deleting.category_display} of ${formatMoney(deleting.amount)} on ${formatDate(deleting.date)} will be removed from the books.` : undefined}
        confirmLabel="Delete"
      />
    </div>
  );
}
