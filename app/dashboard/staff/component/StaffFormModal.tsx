"use client";

import { useState } from "react";
import Modal from "@/app/components/ui/Modal";
import { Field } from "@/app/components/ui/Controls";
import type { Staff } from "@/app/lib/store/types/staff";

/** Values accepted by the backend (staff.models.Staff choices). */
export const ROLE_OPTIONS = [
  { value: "driver", label: "Driver" },
  { value: "manager", label: "Manager" },
  { value: "mechanic", label: "Mechanic" },
  { value: "admin", label: "Administrator" },
  { value: "other", label: "Other" },
];
export const EMPLOYMENT_OPTIONS = [
  { value: "full_time", label: "Full time" },
  { value: "part_time", label: "Part time" },
  { value: "contract", label: "Contract" },
  { value: "casual", label: "Casual" },
];
export const SHIFT_OPTIONS = [
  { value: "day", label: "Day shift" },
  { value: "night", label: "Night shift" },
  { value: "flexible", label: "Flexible" },
  { value: "24_hour", label: "24 hours" },
];
/** Roles that can sign in to the Transport Manager app with Google (mirrors the backend setting). */
export const SIGN_IN_ROLES = new Set(["manager", "admin"]);

const DEPARTMENT_SUGGESTIONS = ["Operations", "Finance", "Maintenance", "Administration", "Customer Service"];

export type StaffFormValues = {
  name: string;
  email: string;
  phone: string;
  role: string;
  department: string;
  employment_type: string;
  shift: string;
  salary: string;
  hire_date: string;
  bank_name: string;
  account_number: string;
  account_name: string;
  driver_license_id: string;
  driver_license_class: string;
};

export function staffToForm(s?: Partial<Staff> | null): StaffFormValues {
  return {
    name: s?.name ?? "",
    email: s?.email ?? "",
    phone: s?.phone ?? "",
    role: s?.role ?? "driver",
    department: s?.department ?? "Operations",
    employment_type: s?.employment_type ?? "full_time",
    shift: s?.shift ?? "day",
    salary: s?.salary != null ? String(s.salary) : "",
    hire_date: s?.hire_date ? s.hire_date.slice(0, 10) : new Date().toISOString().slice(0, 10),
    bank_name: s?.bank_name ?? "",
    account_number: s?.account_number ?? "",
    account_name: s?.account_name ?? "",
    driver_license_id: s?.driver_license_id ?? "",
    driver_license_class: s?.driver_license_class ?? "",
  };
}

export default function StaffFormModal({
  open,
  title,
  description,
  initial,
  submitLabel,
  onClose,
  onSubmit,
}: {
  open: boolean;
  title: string;
  description?: string;
  initial: StaffFormValues;
  submitLabel: string;
  onClose: () => void;
  /** Return an error message to show it on the form, or nothing on success. */
  onSubmit: (values: StaffFormValues) => Promise<string | void>;
}) {
  const [values, setValues] = useState(initial);
  const [lastInitial, setLastInitial] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset when a different record is opened.
  if (initial !== lastInitial) {
    setLastInitial(initial);
    setValues(initial);
    setError(null);
  }

  const set = (key: keyof StaffFormValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const message = await onSubmit({ ...values, name: values.name.trim(), email: values.email.trim(), phone: values.phone.trim() });
    setSaving(false);
    if (message) setError(message);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      dismissible={!saving}
      title={title}
      description={description}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="staff-form" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : submitLabel}
          </button>
        </>
      }
    >
      <form id="staff-form" onSubmit={submit} className="space-y-6">
        {error && (
          <p role="alert" className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger-text">
            {error}
          </p>
        )}

        <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <legend className="mb-3 text-xs font-semibold tracking-wide text-muted uppercase">Personal</legend>
          <Field label="Full name" htmlFor="sf-name" required className="sm:col-span-2">
            <input id="sf-name" className="input" required value={values.name} onChange={set("name")} autoComplete="name" />
          </Field>
          <Field label="Phone" htmlFor="sf-phone" required>
            <input id="sf-phone" type="tel" className="input" required value={values.phone} onChange={set("phone")} placeholder="+233…" />
          </Field>
          <Field
            label="Google account (Gmail)"
            htmlFor="sf-email"
            required
            hint={
              SIGN_IN_ROLES.has(values.role)
                ? "They will sign in to the Transport Manager app with this Google account."
                : "Their Google e-mail. Only managers and administrators can sign in to the apps."
            }
          >
            <input
              id="sf-email"
              type="email"
              required
              autoComplete="off"
              placeholder="name@gmail.com"
              className="input"
              value={values.email}
              onChange={set("email")}
            />
          </Field>
        </fieldset>

        <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <legend className="mb-3 text-xs font-semibold tracking-wide text-muted uppercase">Employment</legend>
          <Field label="Role" htmlFor="sf-role" required>
            <select id="sf-role" className="input" value={values.role} onChange={set("role")}>
              {ROLE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Department" htmlFor="sf-dept">
            <input id="sf-dept" list="sf-depts" className="input" value={values.department} onChange={set("department")} />
            <datalist id="sf-depts">
              {DEPARTMENT_SUGGESTIONS.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </Field>
          <Field label="Employment type" htmlFor="sf-type">
            <select id="sf-type" className="input" value={values.employment_type} onChange={set("employment_type")}>
              {EMPLOYMENT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Shift" htmlFor="sf-shift">
            <select id="sf-shift" className="input" value={values.shift} onChange={set("shift")}>
              {SHIFT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Monthly salary (GH₵)" htmlFor="sf-salary" required>
            <input id="sf-salary" type="number" min={0} step="0.01" inputMode="decimal" className="input" required value={values.salary} onChange={set("salary")} />
          </Field>
          <Field label="Start date" htmlFor="sf-hire" required>
            <input id="sf-hire" type="date" className="input" required value={values.hire_date} onChange={set("hire_date")} />
          </Field>
        </fieldset>

        {values.role === "driver" && (
          <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-xs font-semibold tracking-wide text-muted uppercase">Driver&apos;s licence</legend>
            <Field label="Licence number" htmlFor="sf-lic">
              <input id="sf-lic" className="input font-mono uppercase" value={values.driver_license_id} onChange={set("driver_license_id")} />
            </Field>
            <Field label="Class" htmlFor="sf-class">
              <input id="sf-class" className="input" value={values.driver_license_class} onChange={set("driver_license_class")} placeholder="e.g. B" />
            </Field>
          </fieldset>
        )}

        <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <legend className="mb-3 text-xs font-semibold tracking-wide text-muted uppercase">Salary payment</legend>
          <Field label="Bank / MoMo provider" htmlFor="sf-bank">
            <input id="sf-bank" className="input" value={values.bank_name} onChange={set("bank_name")} />
          </Field>
          <Field label="Account / wallet number" htmlFor="sf-acct">
            <input id="sf-acct" className="input" value={values.account_number} onChange={set("account_number")} />
          </Field>
          <Field label="Account name" htmlFor="sf-acctname">
            <input id="sf-acctname" className="input" value={values.account_name} onChange={set("account_name")} />
          </Field>
        </fieldset>
      </form>
    </Modal>
  );
}
