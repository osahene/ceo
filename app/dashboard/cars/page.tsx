"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  Banknote,
  CarFront,
  Gauge,
  LayoutGrid,
  List,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Wrench,
  X,
} from "lucide-react";
import PageHeader from "@/app/components/ui/PageHeader";
import StatCard from "@/app/components/ui/StatCard";
import EmptyState, { ErrorState } from "@/app/components/ui/EmptyState";
import Modal, { ConfirmDialog } from "@/app/components/ui/Modal";
import { StatusBadge } from "@/app/components/ui/Badge";
import { Field, SearchInput, Segmented, Skeleton } from "@/app/components/ui/Controls";
import Popover from "@/app/components/shell/Popover";
import { deleteCar, fetchCarById, fetchCars, updateCar } from "@/app/lib/store/slices/carsSlice";
import type { AppDispatch, RootState } from "@/app/lib/store/store";
import type { Car, CarFormData } from "@/app/lib/store/types/car";
import { formatMoney, formatNumber, titleCase } from "@/app/lib/format";
import { useOnDataSynced } from "@/app/lib/live";

type StatusFilter = "all" | "available" | "on_rent" | "reserved" | "maintenance" | "retired";
const ON_RENT = new Set(["rented", "extended_booking"]);

function matchesStatus(car: Car, f: StatusFilter) {
  if (f === "all") return true;
  if (f === "on_rent") return ON_RENT.has(car.status);
  return car.status === f;
}

const num = (v: unknown) => Number(v) || 0;

type EditForm = Partial<CarFormData> & { color_hex?: string };

const EDIT_FIELDS: (keyof EditForm)[] = [
  "make", "model", "year", "color", "color_hex", "license_plate", "vin", "purchase_price",
  "purchase_date", "car_type", "fuel_type", "transmission", "seats", "mileage", "features", "description",
  "roadworthy_expiry", "service_interval_km",
];

function toForm(car: Car): EditForm {
  return {
    make: car.make,
    model: car.model,
    year: car.year,
    color: car.color ?? "",
    color_hex: car.color_hex ?? "#3b82f6",
    license_plate: car.license_plate ?? "",
    vin: car.vin ?? "",
    purchase_price: car.purchase_price != null ? num(car.purchase_price) : undefined,
    purchase_date: car.purchase_date ?? undefined,
    car_type: car.car_type ?? "",
    fuel_type: car.fuel_type ?? "petrol",
    transmission: car.transmission ?? "automatic",
    seats: car.seats ?? 5,
    mileage: car.mileage ?? 0,
    features: car.features ?? [],
    description: car.description ?? "",
    roadworthy_expiry: car.roadworthy_expiry ?? "",
    service_interval_km: car.service_interval_km ?? 5000,
  };
}

function CarImage({ car, className = "" }: { car: Car; className?: string }) {
  const src = car.images?.[0];
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- images come from an external media host
    <img src={src} alt={`${car.make} ${car.model}`} loading="lazy" className={`h-full w-full object-cover ${className}`} />
  ) : (
    <div className="flex h-full w-full items-center justify-center text-muted/40">
      <CarFront className="size-10" aria-hidden />
    </div>
  );
}

function CarActions({ car, onEdit, onDelete }: { car: Car; onEdit: () => void; onDelete: () => void }) {
  return (
    <Popover
      label={`Actions for ${car.make} ${car.model}`}
      width="w-44"
      trigger={({ toggle, open }) => (
        <button type="button" className="btn-icon" onClick={toggle} aria-expanded={open} aria-label="More actions">
          <MoreHorizontal className="size-4" />
        </button>
      )}
    >
      {(close) => (
        <div className="p-1.5">
          <button
            type="button"
            onClick={() => {
              close();
              onEdit();
            }}
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-foreground hover:bg-surface-muted"
          >
            <Pencil className="size-4 text-muted" /> Edit details
          </button>
          <button
            type="button"
            onClick={() => {
              close();
              onDelete();
            }}
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-danger-text hover:bg-danger-soft"
          >
            <Trash2 className="size-4" /> Delete car
          </button>
        </div>
      )}
    </Popover>
  );
}

export default function CarsPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { cars, loading, error } = useSelector((s: RootState) => s.cars);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [view, setView] = useState<"grid" | "table">("grid");

  // Edit state
  const [editing, setEditing] = useState<Car | null>(null);
  const [form, setForm] = useState<EditForm>({});
  const [initial, setInitial] = useState<EditForm>({});
  const [detailLoading, setDetailLoading] = useState(false);
  const [imagesToKeep, setImagesToKeep] = useState<string[]>([]);
  const [newImages, setNewImages] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // Delete state
  const [deleting, setDeleting] = useState<Car | null>(null);
  const [deleteDetail, setDeleteDetail] = useState<Car | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(() => {
    void dispatch(fetchCars());
  }, [dispatch]);
  useEffect(load, [load]);
  useOnDataSynced(load);

  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const counts = useMemo(() => {
    const c: Record<StatusFilter, number> = { all: cars.length, available: 0, on_rent: 0, reserved: 0, maintenance: 0, retired: 0 };
    cars.forEach((car) => {
      if (ON_RENT.has(car.status)) c.on_rent++;
      else if (car.status in c) c[car.status as StatusFilter]++;
    });
    return c;
  }, [cars]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cars.filter(
      (car) =>
        matchesStatus(car, filter) &&
        (!q || `${car.make} ${car.model} ${car.color} ${car.license_plate ?? ""} ${car.year}`.toLowerCase().includes(q))
    );
  }, [cars, search, filter]);

  const totals = useMemo(() => {
    const revenue = cars.reduce((s, c) => s + num(c.total_revenue), 0);
    const expenses = cars.reduce((s, c) => s + num(c.total_expenses), 0);
    const operational = cars.filter((c) => c.status !== "retired").length;
    return { revenue, expenses, profit: revenue - expenses, operational };
  }, [cars]);

  // ---- Edit ---------------------------------------------------------------
  const openEdit = async (car: Car) => {
    setEditing(car);
    const f = toForm(car);
    setForm(f);
    setInitial(f);
    setImagesToKeep(car.images ?? []);
    setNewImages([]);
    setPreviews([]);
    // The list omits purchase details and type; load the full record before editing.
    setDetailLoading(true);
    const res = await dispatch(fetchCarById(car.id));
    if (fetchCarById.fulfilled.match(res) && res.payload) {
      const full = toForm({ ...car, ...res.payload });
      setForm(full);
      setInitial(full);
    }
    setDetailLoading(false);
  };

  const closeEdit = () => {
    if (saving) return;
    setEditing(null);
  };

  const set = <K extends keyof EditForm>(key: K, value: EditForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const fd = new FormData();
    let changes = 0;
    EDIT_FIELDS.forEach((key) => {
      const now = form[key];
      const before = initial[key];
      if (JSON.stringify(now ?? "") === JSON.stringify(before ?? "")) return;
      if (now === undefined || now === null) return;
      fd.append(key, Array.isArray(now) ? JSON.stringify(now.filter(Boolean)) : String(now));
      changes++;
    });
    const originalImages = editing.images ?? [];
    if (imagesToKeep.length !== originalImages.length || newImages.length) {
      fd.append("images_to_keep", JSON.stringify(imagesToKeep));
      newImages.forEach((file) => fd.append("new_images", file));
      changes++;
    }
    if (!changes) {
      setEditing(null);
      return;
    }
    setSaving(true);
    const res = await dispatch(updateCar({ id: editing.id, carData: fd }));
    setSaving(false);
    if (updateCar.fulfilled.match(res)) setEditing(null);
  };

  // ---- Delete -------------------------------------------------------------
  const openDelete = async (car: Car) => {
    setDeleting(car);
    setDeleteDetail(null);
    const res = await dispatch(fetchCarById(car.id));
    if (fetchCarById.fulfilled.match(res)) setDeleteDetail(res.payload as Car);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    await dispatch(deleteCar(deleting.id));
    setDeleteBusy(false);
    setDeleting(null);
  };

  const detailCounts = deleteDetail as unknown as Record<string, unknown[] | undefined> | null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fleet"
        description="Every vehicle, where it is now, and what it earns versus what it costs."
        actions={
          <Link href="/dashboard/cars/new" className="btn btn-primary">
            <Plus className="size-4" />
            Register car
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Vehicles" value={formatNumber(totals.operational)} icon={CarFront} hint={`${counts.retired} retired`} loading={loading && !cars.length} />
        <StatCard
          label="Available now"
          value={formatNumber(counts.available)}
          icon={Gauge}
          tone="success"
          hint={`${counts.on_rent} on rent · ${counts.reserved} reserved`}
          loading={loading && !cars.length}
        />
        <StatCard
          label="Lifetime net profit"
          value={formatMoney(totals.profit)}
          icon={Banknote}
          tone={totals.profit >= 0 ? "success" : "danger"}
          hint={`${formatMoney(totals.revenue)} revenue`}
          loading={loading && !cars.length}
        />
        <StatCard
          label="In maintenance"
          value={formatNumber(counts.maintenance)}
          icon={Wrench}
          tone={counts.maintenance ? "warning" : "neutral"}
          hint={`${formatMoney(totals.expenses)} total expenses`}
          loading={loading && !cars.length}
        />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Segmented
          label="Vehicle status"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: counts.all },
            { value: "available", label: "Available", count: counts.available },
            { value: "on_rent", label: "On rent", count: counts.on_rent },
            { value: "reserved", label: "Reserved", count: counts.reserved },
            { value: "maintenance", label: "Maintenance", count: counts.maintenance },
            { value: "retired", label: "Retired", count: counts.retired },
          ]}
        />
        <div className="flex items-center gap-2">
          <SearchInput value={search} onChange={setSearch} placeholder="Search make, model, plate" className="w-full lg:w-72" />
          <div className="hidden rounded-lg bg-surface-muted p-1 sm:flex" role="group" aria-label="Layout">
            <button
              type="button"
              onClick={() => setView("grid")}
              aria-pressed={view === "grid"}
              className={`rounded-md p-1.5 ${view === "grid" ? "bg-surface text-foreground shadow-sm" : "text-muted"}`}
              aria-label="Grid view"
            >
              <LayoutGrid className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setView("table")}
              aria-pressed={view === "table"}
              className={`rounded-md p-1.5 ${view === "table" ? "bg-surface text-foreground shadow-sm" : "text-muted"}`}
              aria-label="Table view"
            >
              <List className="size-4" />
            </button>
          </div>
        </div>
      </div>

      {loading && !cars.length ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-72" />
          ))}
        </div>
      ) : error && !cars.length ? (
        <div className="card">
          <ErrorState message={error} onRetry={load} />
        </div>
      ) : !filtered.length ? (
        <div className="card">
          <EmptyState
            icon={CarFront}
            title={cars.length ? "No vehicles match" : "No vehicles registered yet"}
            description={cars.length ? "Try a different search or status." : "Register the first car to start tracking the fleet."}
            action={
              !cars.length && (
                <Link href="/dashboard/cars/new" className="btn btn-primary">
                  <Plus className="size-4" /> Register car
                </Link>
              )
            }
          />
        </div>
      ) : view === "grid" ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((car) => {
            const profit = num(car.total_revenue) - num(car.total_expenses);
            return (
              <article key={car.id} className="card group flex flex-col overflow-hidden">
                <Link href={`/dashboard/cars/${car.id}`} className="relative block aspect-[16/9] overflow-hidden bg-surface-muted">
                  <CarImage car={car} className="transition-transform duration-300 group-hover:scale-[1.03]" />
                  <span className="absolute top-3 left-3">
                    <StatusBadge status={car.status} />
                  </span>
                </Link>
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/dashboard/cars/${car.id}`} className="block truncate font-semibold text-foreground hover:text-primary-text">
                        {car.make} {car.model} <span className="font-normal text-muted">{car.year}</span>
                      </Link>
                      <p className="mt-0.5 flex items-center gap-2 text-sm text-muted">
                        <span className="rounded border border-border bg-surface-muted px-1.5 font-mono text-xs text-foreground">
                          {car.license_plate || "—"}
                        </span>
                        <span
                          className="size-3 rounded-full ring-1 ring-border"
                          style={{ backgroundColor: car.color_hex || undefined }}
                          aria-hidden
                        />
                        <span className="truncate">{titleCase(car.color)}</span>
                      </p>
                    </div>
                    <CarActions car={car} onEdit={() => openEdit(car)} onDelete={() => openDelete(car)} />
                  </div>
                  <p className="mt-2 text-xs text-muted">
                    {[titleCase(car.fuel_type), titleCase(car.transmission), car.seats ? `${car.seats} seats` : null, car.mileage != null ? `${formatNumber(car.mileage)} km` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <div className="flex-1" />
                  <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-3 text-xs">
                    <div>
                      <dt className="text-muted">Revenue</dt>
                      <dd className="tabular mt-0.5 font-semibold text-foreground">{formatMoney(car.total_revenue)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Expenses</dt>
                      <dd className="tabular mt-0.5 font-semibold text-foreground">{formatMoney(car.total_expenses)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Net</dt>
                      <dd className={`tabular mt-0.5 font-semibold ${profit >= 0 ? "text-success-text" : "text-danger-text"}`}>
                        {formatMoney(profit)}
                      </dd>
                    </div>
                  </dl>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Plate</th>
                <th>Status</th>
                <th className="text-right">Revenue</th>
                <th className="text-right">Expenses</th>
                <th className="text-right">Net</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((car) => {
                const profit = num(car.total_revenue) - num(car.total_expenses);
                return (
                  <tr key={car.id}>
                    <td>
                      <Link href={`/dashboard/cars/${car.id}`} className="flex items-center gap-3">
                        <span className="h-10 w-14 shrink-0 overflow-hidden rounded-md bg-surface-muted">
                          <CarImage car={car} />
                        </span>
                        <span>
                          <span className="block font-medium text-foreground hover:text-primary-text">
                            {car.make} {car.model}
                          </span>
                          <span className="text-xs text-muted">
                            {car.year} · {titleCase(car.fuel_type)}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="font-mono text-xs">{car.license_plate}</td>
                    <td>
                      <StatusBadge status={car.status} />
                    </td>
                    <td className="tabular text-right">{formatMoney(car.total_revenue)}</td>
                    <td className="tabular text-right">{formatMoney(car.total_expenses)}</td>
                    <td className={`tabular text-right font-medium ${profit >= 0 ? "text-success-text" : "text-danger-text"}`}>{formatMoney(profit)}</td>
                    <td>
                      <CarActions car={car} onEdit={() => openEdit(car)} onDelete={() => openDelete(car)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Edit */}
      <Modal
        open={!!editing}
        onClose={closeEdit}
        size="lg"
        dismissible={!saving}
        title={editing ? `Edit ${editing.make} ${editing.model}` : ""}
        description="Only the fields you change are saved."
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={closeEdit} disabled={saving}>
              Cancel
            </button>
            <button type="submit" form="edit-car" className="btn btn-primary" disabled={saving || detailLoading}>
              {saving ? "Saving…" : "Save changes"}
            </button>
          </>
        }
      >
        <form id="edit-car" onSubmit={submitEdit} className="space-y-5">
          {detailLoading && <p className="rounded-lg bg-surface-muted px-3 py-2 text-xs text-muted">Loading full vehicle record…</p>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Make" htmlFor="ec-make" required>
              <input id="ec-make" className="input" value={form.make ?? ""} onChange={(e) => set("make", e.target.value)} required />
            </Field>
            <Field label="Model" htmlFor="ec-model" required>
              <input id="ec-model" className="input" value={form.model ?? ""} onChange={(e) => set("model", e.target.value)} required />
            </Field>
            <Field label="Year" htmlFor="ec-year" required>
              <input id="ec-year" type="number" min={1990} max={2100} className="input" value={form.year ?? ""} onChange={(e) => set("year", parseInt(e.target.value) || undefined)} required />
            </Field>
            <Field label="Licence plate" htmlFor="ec-plate" required>
              <input id="ec-plate" className="input font-mono uppercase" value={form.license_plate ?? ""} onChange={(e) => set("license_plate", e.target.value.toUpperCase())} required />
            </Field>
            <Field label="Colour" htmlFor="ec-color" hint="Name shown to customers, e.g. Silver">
              <div className="flex gap-2">
                <input id="ec-color" className="input" value={form.color ?? ""} onChange={(e) => set("color", e.target.value)} />
                <input
                  type="color"
                  aria-label="Colour swatch"
                  value={form.color_hex ?? "#3b82f6"}
                  onChange={(e) => set("color_hex", e.target.value)}
                  className="h-[38px] w-12 shrink-0 cursor-pointer rounded-lg border border-border-strong bg-surface p-1"
                />
              </div>
            </Field>
            <Field label="Body type" htmlFor="ec-type" hint="e.g. Sedan, SUV">
              <input id="ec-type" className="input" value={form.car_type ?? ""} onChange={(e) => set("car_type", e.target.value)} />
            </Field>
            <Field label="Fuel" htmlFor="ec-fuel">
              <select id="ec-fuel" className="input" value={form.fuel_type ?? "petrol"} onChange={(e) => set("fuel_type", e.target.value as CarFormData["fuel_type"])}>
                <option value="petrol">Petrol</option>
                <option value="diesel">Diesel</option>
                <option value="electric">Electric</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </Field>
            <Field label="Transmission" htmlFor="ec-trans">
              <select id="ec-trans" className="input" value={form.transmission ?? "automatic"} onChange={(e) => set("transmission", e.target.value as CarFormData["transmission"])}>
                <option value="automatic">Automatic</option>
                <option value="manual">Manual</option>
              </select>
            </Field>
            <Field label="Seats" htmlFor="ec-seats">
              <input id="ec-seats" type="number" min={1} className="input" value={form.seats ?? ""} onChange={(e) => set("seats", parseInt(e.target.value) || undefined)} />
            </Field>
            <Field label="Mileage (km)" htmlFor="ec-mileage">
              <input id="ec-mileage" type="number" min={0} className="input" value={form.mileage ?? ""} onChange={(e) => set("mileage", parseInt(e.target.value) || 0)} />
            </Field>
            <Field label="Purchase price (GH₵)" htmlFor="ec-price">
              <input
                id="ec-price"
                type="number"
                min={0}
                step="0.01"
                className="input"
                value={form.purchase_price ?? ""}
                onChange={(e) => set("purchase_price", e.target.value === "" ? undefined : parseFloat(e.target.value))}
                disabled={detailLoading}
              />
            </Field>
            <Field label="Purchase date" htmlFor="ec-date">
              <input id="ec-date" type="date" className="input" value={form.purchase_date ?? ""} onChange={(e) => set("purchase_date", e.target.value)} disabled={detailLoading} />
            </Field>
            <Field label="Roadworthy expires" htmlFor="ec-rw" hint="Alert 30 days before.">
              <input id="ec-rw" type="date" className="input" value={form.roadworthy_expiry ?? ""} onChange={(e) => set("roadworthy_expiry", e.target.value)} />
            </Field>
            <Field label="Service every (km)" htmlFor="ec-int">
              <input
                id="ec-int"
                type="number"
                min={500}
                step={500}
                className="input"
                value={form.service_interval_km ?? ""}
                onChange={(e) => set("service_interval_km", parseInt(e.target.value) || undefined)}
              />
            </Field>
            <Field label="VIN" htmlFor="ec-vin" className="sm:col-span-2">
              <input id="ec-vin" className="input font-mono uppercase" value={form.vin ?? ""} onChange={(e) => set("vin", e.target.value.toUpperCase())} />
            </Field>
            <Field label="Features" htmlFor="ec-features" hint="Separate with commas, e.g. Bluetooth, Reverse camera" className="sm:col-span-2">
              <input
                id="ec-features"
                className="input"
                value={(form.features ?? []).join(", ")}
                onChange={(e) => set("features", e.target.value.split(",").map((f) => f.trim()))}
              />
            </Field>
            <Field label="Description" htmlFor="ec-desc" hint="Shown on the public website" className="sm:col-span-2">
              <textarea id="ec-desc" rows={3} className="input" value={form.description ?? ""} onChange={(e) => set("description", e.target.value)} />
            </Field>
          </div>

          <div>
            <p className="label">Photos</p>
            <div className="flex flex-wrap gap-3">
              {imagesToKeep.map((url) => (
                <div key={url} className="group relative size-24 overflow-hidden rounded-lg border border-border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setImagesToKeep((list) => list.filter((u) => u !== url))}
                    className="absolute top-1 right-1 rounded-full bg-slate-950/70 p-1 text-white"
                    aria-label="Remove photo"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
              {previews.map((url, i) => (
                <div key={url} className="relative size-24 overflow-hidden rounded-lg border-2 border-dashed border-primary/50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => {
                      setNewImages((l) => l.filter((_, j) => j !== i));
                      setPreviews((l) => l.filter((_, j) => j !== i));
                    }}
                    className="absolute top-1 right-1 rounded-full bg-slate-950/70 p-1 text-white"
                    aria-label="Remove new photo"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
              <label className="flex size-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-border-strong text-xs text-muted hover:border-primary hover:text-primary-text">
                <Upload className="size-5" />
                Add photos
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    setNewImages((l) => [...l, ...files]);
                    setPreviews((l) => [...l, ...files.map((f) => URL.createObjectURL(f))]);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          </div>
        </form>
      </Modal>

      {/* Delete */}
      <ConfirmDialog
        open={!!deleting}
        onClose={() => !deleteBusy && setDeleting(null)}
        onConfirm={confirmDelete}
        busy={deleteBusy}
        title={deleting ? `Delete ${deleting.make} ${deleting.model}?` : ""}
        confirmLabel="Delete permanently"
        message={
          <>
            <span className="font-mono">{deleting?.license_plate}</span> and its history will be removed. This can&apos;t be undone.
            Consider marking the car as retired instead.
          </>
        }
      >
        <dl className="mt-3 divide-y divide-border rounded-lg border border-border text-sm">
          {[
            ["Bookings", "bookings"],
            ["Maintenance records", "maintenance_records"],
            ["Insurance policies", "insurance_policies"],
            ["Timeline events", "timeline_events"],
          ].map(([label, key]) => (
            <div key={key} className="flex justify-between px-3 py-2">
              <dt className="text-muted">{label}</dt>
              <dd className="tabular font-medium text-foreground">
                {detailCounts ? (detailCounts[key]?.length ?? 0) : "…"}
              </dd>
            </div>
          ))}
        </dl>
      </ConfirmDialog>
    </div>
  );
}
