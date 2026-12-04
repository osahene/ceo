"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { ArrowLeft, Check, ImagePlus, Loader2, X } from "lucide-react";
import Panel from "@/app/components/ui/Panel";
import { Field } from "@/app/components/ui/Controls";
import type { AppDispatch, RootState } from "@/app/lib/store/store";
import { clearError, createCar } from "@/app/lib/store/slices/carsSlice";
import type { CarFormData } from "@/app/lib/store/types/car";
import { isQueuedOfflineError } from "@/app/utils/axiosInstance";

const FEATURE_OPTIONS = [
  "Air Conditioning", "Bluetooth", "GPS Navigation", "Backup Camera", "Sunroof", "Leather Seats",
  "Heated Seats", "Automatic Windows", "Keyless Entry", "Cruise Control", "USB Ports", "Apple CarPlay",
  "Android Auto", "Parking Sensors", "Blind Spot Monitor", "Lane Departure Warning", "Adaptive Cruise Control",
];

const MAKE_OPTIONS = [
  "Toyota", "Honda", "Hyundai", "Kia", "Nissan", "Mercedes-Benz", "BMW", "Ford", "Volkswagen", "Mazda",
  "Mitsubishi", "Suzuki", "Lexus", "Land Rover", "Audi", "Chevrolet", "Jeep", "Peugeot", "Renault", "Subaru",
  "Volvo", "Tesla", "Porsche", "Infiniti", "Jaguar", "Mini", "Fiat", "Genesis", "Cadillac", "Dodge",
];

const CAR_TYPES = ["Sedan", "SUV", "Crossover", "Hatchback", "Pick-up", "Van", "Mini-van", "Bus", "Mini-bus", "Coupe", "Convertible"];

const COLOR_OPTIONS = [
  { name: "White", hex: "#FFFFFF" },
  { name: "Black", hex: "#111111" },
  { name: "Silver", hex: "#C0C0C0" },
  { name: "Grey", hex: "#808080" },
  { name: "Red", hex: "#C62828" },
  { name: "Blue", hex: "#1D4ED8" },
  { name: "Navy Blue", hex: "#1E2A5A" },
  { name: "Green", hex: "#2E7D32" },
  { name: "Gold", hex: "#C9A227" },
  { name: "Brown", hex: "#6D4C41" },
  { name: "Beige", hex: "#E8DCC4" },
  { name: "Burgundy", hex: "#800020" },
];

const today = () => new Date().toISOString().slice(0, 10);
const inAYear = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
};

type Form = CarFormData & { color_hex: string };

export default function RegisterNewCarPage() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { creating, error } = useSelector((s: RootState) => s.cars);

  const [form, setForm] = useState<Form>({
    make: "",
    model: "",
    year: new Date().getFullYear(),
    color: "White",
    color_hex: "#FFFFFF",
    license_plate: "",
    vin: "",
    purchase_price: 0,
    purchase_date: today(),
    car_type: "",
    fuel_type: "petrol",
    transmission: "automatic",
    seats: 5,
    mileage: 0,
    features: [],
    description: "",
    insurance_company: "",
    policy_number: "",
    policy_type: "",
    insurance_amount: 0,
    insurance_start_date: today(),
    insurance_end_date: inAYear(),
    roadworthy_expiry: "",
    service_interval_km: 5000,
    images: [],
  });
  const [previews, setPreviews] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => () => void dispatch(clearError()), [dispatch]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key as string]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key as string];
        return next;
      });
    }
  };

  const toggleFeature = (feature: string) =>
    set("features", form.features.includes(feature) ? form.features.filter((f) => f !== feature) : [...form.features, feature]);

  const addImages = (files: FileList | null) => {
    const list = Array.from(files ?? []).filter((f) => f.type.startsWith("image/"));
    if (!list.length) return;
    set("images", [...(form.images ?? []), ...list]);
    setPreviews((p) => [...p, ...list.map((f) => URL.createObjectURL(f))]);
  };

  const removeImage = (i: number) => {
    set("images", (form.images ?? []).filter((_, j) => j !== i));
    setPreviews((p) => p.filter((_, j) => j !== i));
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.make.trim()) e.make = "Choose or type the make";
    if (!form.model.trim()) e.model = "Enter the model";
    if (!form.license_plate.trim()) e.license_plate = "Enter the licence plate";
    if (!form.purchase_price || form.purchase_price <= 0) e.purchase_price = "Enter the purchase price";
    if (!form.insurance_company?.trim()) e.insurance_company = "Enter the insurer";
    if (!form.policy_number?.trim()) e.policy_number = "Enter the policy number";
    if (!form.policy_type) e.policy_type = "Choose the cover type";
    if (!form.insurance_amount || form.insurance_amount <= 0) e.insurance_amount = "Enter the premium";
    if (!form.insurance_start_date) e.insurance_start_date = "Required";
    if (!form.insurance_end_date) e.insurance_end_date = "Required";
    if (form.insurance_start_date && form.insurance_end_date && form.insurance_end_date <= form.insurance_start_date)
      e.insurance_end_date = "Must be after the start date";
    setErrors(e);
    if (Object.keys(e).length) {
      document.getElementById(`f-${Object.keys(e)[0]}`)?.focus();
      return false;
    }
    return true;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    try {
      await dispatch(createCar({ ...form, license_plate: form.license_plate.trim().toUpperCase() })).unwrap();
      toast.success(`${form.make} ${form.model} added to the fleet`);
      router.push("/dashboard/cars");
    } catch (err) {
      if (isQueuedOfflineError(err)) router.push("/dashboard/cars");
    }
  };

  const err = (k: string) => errors[k];

  return (
    <form onSubmit={submit} noValidate className="mx-auto max-w-5xl space-y-6 pb-24">
      <div>
        <Link href="/dashboard/cars" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
          <ArrowLeft className="size-4" /> Fleet
        </Link>
        <h1 className="mt-3 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">Register a vehicle</h1>
        <p className="mt-1 text-sm text-muted">Add a car to the fleet. It appears on the public website once saved.</p>
      </div>

      {error && !isQueuedOfflineError(error) && (
        <div role="alert" className="rounded-lg border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger-text">
          {error}
        </div>
      )}

      <Panel title="Vehicle" description="How the car is identified">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Make" htmlFor="f-make" required error={err("make")}>
            <input id="f-make" list="makes" className="input" value={form.make} onChange={(e) => set("make", e.target.value)} placeholder="e.g. Toyota" />
            <datalist id="makes">
              {MAKE_OPTIONS.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </Field>
          <Field label="Model" htmlFor="f-model" required error={err("model")}>
            <input id="f-model" className="input" value={form.model} onChange={(e) => set("model", e.target.value)} placeholder="e.g. Corolla" />
          </Field>
          <Field label="Year" htmlFor="f-year" required>
            <select id="f-year" className="input" value={form.year} onChange={(e) => set("year", Number(e.target.value))}>
              {Array.from({ length: 40 }, (_, i) => new Date().getFullYear() - i).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Licence plate" htmlFor="f-license_plate" required error={err("license_plate")}>
            <input
              id="f-license_plate"
              className="input font-mono uppercase"
              value={form.license_plate}
              onChange={(e) => set("license_plate", e.target.value.toUpperCase())}
              placeholder="GR 1234-24"
            />
          </Field>
          <Field label="VIN" htmlFor="f-vin" hint="17 characters, optional">
            <input id="f-vin" maxLength={17} className="input font-mono uppercase" value={form.vin ?? ""} onChange={(e) => set("vin", e.target.value.toUpperCase())} />
          </Field>
          <Field label="Body type" htmlFor="f-car_type">
            <select id="f-car_type" className="input" value={form.car_type} onChange={(e) => set("car_type", e.target.value)}>
              <option value="">Select…</option>
              {CAR_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="mt-5">
          <p className="label">Colour</p>
          <div className="flex flex-wrap gap-2">
            {COLOR_OPTIONS.map((c) => {
              const active = form.color === c.name;
              return (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => {
                    set("color", c.name);
                    set("color_hex", c.hex);
                  }}
                  aria-pressed={active}
                  className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors ${
                    active ? "border-primary bg-primary-soft text-primary-text" : "border-border text-foreground hover:bg-surface-muted"
                  }`}
                >
                  <span className="size-3.5 rounded-full ring-1 ring-border-strong" style={{ backgroundColor: c.hex }} aria-hidden />
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>
      </Panel>

      <Panel title="Specifications">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Field label="Fuel" htmlFor="f-fuel_type">
            <select id="f-fuel_type" className="input" value={form.fuel_type} onChange={(e) => set("fuel_type", e.target.value as Form["fuel_type"])}>
              <option value="petrol">Petrol</option>
              <option value="diesel">Diesel</option>
              <option value="hybrid">Hybrid</option>
              <option value="electric">Electric</option>
            </select>
          </Field>
          <Field label="Transmission" htmlFor="f-transmission">
            <select id="f-transmission" className="input" value={form.transmission} onChange={(e) => set("transmission", e.target.value as Form["transmission"])}>
              <option value="automatic">Automatic</option>
              <option value="manual">Manual</option>
            </select>
          </Field>
          <Field label="Seats" htmlFor="f-seats">
            <input id="f-seats" type="number" min={1} max={60} className="input" value={form.seats} onChange={(e) => set("seats", Number(e.target.value) || 1)} />
          </Field>
          <Field label="Mileage (km)" htmlFor="f-mileage">
            <input id="f-mileage" type="number" min={0} className="input" value={form.mileage} onChange={(e) => set("mileage", Number(e.target.value) || 0)} />
          </Field>
        </div>
        <div className="mt-5">
          <p className="label">Features</p>
          <div className="flex flex-wrap gap-2">
            {FEATURE_OPTIONS.map((f) => {
              const active = form.features.includes(f);
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => toggleFeature(f)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors ${
                    active ? "border-primary bg-primary-soft text-primary-text" : "border-border text-muted hover:text-foreground"
                  }`}
                >
                  {active && <Check className="size-3.5" aria-hidden />}
                  {f}
                </button>
              );
            })}
          </div>
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Purchase and papers">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Purchase price (GH₵)" htmlFor="f-purchase_price" required error={err("purchase_price")}>
              <input
                id="f-purchase_price"
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                className="input"
                value={form.purchase_price || ""}
                onChange={(e) => set("purchase_price", Number(e.target.value) || 0)}
              />
            </Field>
            <Field label="Purchase date" htmlFor="f-purchase_date" required hint="Depreciation starts from this date.">
              <input id="f-purchase_date" type="date" max={today()} className="input" value={form.purchase_date} onChange={(e) => set("purchase_date", e.target.value)} />
            </Field>
            <Field label="Roadworthy expires" htmlFor="f-roadworthy" hint="You'll be alerted 30 days before.">
              <input id="f-roadworthy" type="date" className="input" value={form.roadworthy_expiry ?? ""} onChange={(e) => set("roadworthy_expiry", e.target.value)} />
            </Field>
            <Field label="Service every (km)" htmlFor="f-interval">
              <input
                id="f-interval"
                type="number"
                min={500}
                step={500}
                className="input"
                value={form.service_interval_km ?? ""}
                onChange={(e) => set("service_interval_km", Number(e.target.value) || undefined)}
              />
            </Field>
          </div>
        </Panel>

        <Panel title="Insurance" description="Current policy - you'll be alerted 30 days before it expires">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Insurer" htmlFor="f-insurance_company" required error={err("insurance_company")}>
              <input id="f-insurance_company" className="input" value={form.insurance_company ?? ""} onChange={(e) => set("insurance_company", e.target.value)} placeholder="e.g. SIC Insurance" />
            </Field>
            <Field label="Policy number" htmlFor="f-policy_number" required error={err("policy_number")}>
              <input id="f-policy_number" className="input" value={form.policy_number ?? ""} onChange={(e) => set("policy_number", e.target.value)} />
            </Field>
            <Field label="Cover" htmlFor="f-policy_type" required error={err("policy_type")}>
              <select id="f-policy_type" className="input" value={form.policy_type ?? ""} onChange={(e) => set("policy_type", e.target.value)}>
                <option value="">Select…</option>
                <option value="comprehensive">Comprehensive</option>
                <option value="third_party">Third party</option>
                <option value="liability">Liability</option>
              </select>
            </Field>
            <Field label="Premium (GH₵)" htmlFor="f-insurance_amount" required error={err("insurance_amount")}>
              <input
                id="f-insurance_amount"
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                className="input"
                value={form.insurance_amount || ""}
                onChange={(e) => set("insurance_amount", Number(e.target.value) || 0)}
              />
            </Field>
            <Field label="Starts" htmlFor="f-insurance_start_date" required error={err("insurance_start_date")}>
              <input id="f-insurance_start_date" type="date" className="input" value={form.insurance_start_date ?? ""} onChange={(e) => set("insurance_start_date", e.target.value)} />
            </Field>
            <Field label="Expires" htmlFor="f-insurance_end_date" required error={err("insurance_end_date")}>
              <input id="f-insurance_end_date" type="date" className="input" value={form.insurance_end_date ?? ""} onChange={(e) => set("insurance_end_date", e.target.value)} />
            </Field>
          </div>
        </Panel>
      </div>

      <Panel title="Photos & description" description="Shown to customers on the public website">
        <div className="flex flex-wrap gap-3">
          {previews.map((src, i) => (
            <div key={src} className="relative size-28 overflow-hidden rounded-lg border border-border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
              {i === 0 && <span className="absolute bottom-1 left-1 rounded bg-slate-950/70 px-1.5 text-[10px] text-white">Cover</span>}
              <button
                type="button"
                onClick={() => removeImage(i)}
                className="absolute top-1 right-1 rounded-full bg-slate-950/70 p-1 text-white"
                aria-label={`Remove photo ${i + 1}`}
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
          <label
            className="flex size-28 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-border-strong text-xs text-muted transition-colors hover:border-primary hover:text-primary-text"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              addImages(e.dataTransfer.files);
            }}
          >
            <ImagePlus className="size-6" />
            Add photos
            <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => (addImages(e.target.files), (e.target.value = ""))} />
          </label>
        </div>
        <Field label="Description" htmlFor="f-description" className="mt-5">
          <textarea
            id="f-description"
            rows={4}
            className="input"
            value={form.description ?? ""}
            onChange={(e) => set("description", e.target.value)}
            placeholder="Comfortable, fuel-efficient sedan ideal for city trips…"
          />
        </Field>
      </Panel>

      {/* Sticky action bar */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/95 backdrop-blur lg:left-[var(--sidebar-w,0px)]">
        <div className="safe-bottom mx-auto flex max-w-5xl items-center justify-end gap-2 px-4 py-3 sm:px-6">
          <Link href="/dashboard/cars" className="btn btn-secondary">
            Cancel
          </Link>
          <button type="submit" className="btn btn-primary" disabled={creating}>
            {creating && <Loader2 className="size-4 animate-spin" />}
            {creating ? "Saving…" : "Register vehicle"}
          </button>
        </div>
      </div>
    </form>
  );
}
