"use client";

import { Suspense, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useDispatch, useSelector } from "react-redux";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { toast } from "react-hot-toast";
import { BarChart3, Eye, EyeOff, Loader2, ShieldCheck, WifiOff } from "lucide-react";
import type { AppDispatch, RootState } from "@/app/lib/store/store";
import { loginUser } from "@/app/lib/store/slices/authSlice";

interface LoginForm {
  email: string;
  password: string;
}

function loginErrorMessage(error: unknown) {
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const e = error as Record<string, unknown>;
    for (const key of ["detail", "message", "error", "non_field_errors"]) {
      const v = e[key];
      if (typeof v === "string") return v;
      if (Array.isArray(v) && typeof v[0] === "string") return v[0];
    }
  }
  return typeof navigator !== "undefined" && !navigator.onLine
    ? "You're offline. Connect to the internet to sign in."
    : "Invalid email or password.";
}

const highlights = [
  { icon: BarChart3, text: "Live revenue, fleet utilisation and bookings" },
  { icon: ShieldCheck, text: "Full oversight of the transport manager's work" },
  { icon: WifiOff, text: "Keeps working offline and syncs when you reconnect" },
];

function LoginForm() {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next")?.startsWith("/dashboard") ? searchParams.get("next")! : "/dashboard";
  const isAuthenticated = useSelector((s: RootState) => s.auth.isAuthenticated);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>();

  useEffect(() => {
    if (isAuthenticated) router.replace(next);
  }, [isAuthenticated, router, next]);

  const onSubmit = async (data: LoginForm) => {
    setLoading(true);
    try {
      await dispatch(loginUser(data)).unwrap();
      toast.success("Welcome back");
      router.replace(next);
    } catch (error) {
      toast.error(loginErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-[#0b1f4d] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-32 -right-32 size-[520px] rounded-full bg-[radial-gradient(circle,rgba(59,130,246,0.35),transparent_65%)]"
        />
        <div className="relative flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-white text-sm font-extrabold text-[#1d4ed8]">YOS</span>
          <span className="text-lg font-semibold">YOS Car Rentals</span>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight">The executive console for your rental business.</h1>
          <ul className="mt-10 space-y-5">
            {highlights.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-blue-100">
                <span className="flex size-9 items-center justify-center rounded-lg bg-white/10">
                  <Icon className="size-[18px]" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-blue-200/70">© {new Date().getFullYear()} YOS Car Rentals · Kumasi, Ghana</p>
      </aside>

      {/* Form */}
      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-xs font-extrabold text-primary-foreground">YOS</span>
            <span className="font-semibold text-foreground">YOS Car Rentals</span>
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">Sign in</h2>
          <p className="mt-1.5 text-sm text-muted">Use your executive account to continue.</p>

          <form className="mt-8 space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
            <div>
              <label htmlFor="email" className="label">
                Email address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                autoFocus
                className="input py-2.5"
                aria-invalid={!!errors.email}
                {...register("email", {
                  required: "Enter your email address",
                  pattern: { value: /^\S+@\S+\.\S+$/, message: "Enter a valid email address" },
                })}
              />
              {errors.email && <p className="mt-1.5 text-xs text-danger-text">{errors.email.message}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="label">
                  Password
                </label>
                <Link href="/auth/forgot-password" className="mb-1.5 text-xs font-medium text-primary-text hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  className="input py-2.5 pr-10"
                  aria-invalid={!!errors.password}
                  {...register("password", { required: "Enter your password" })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted hover:text-foreground"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {errors.password && <p className="mt-1.5 text-xs text-danger-text">{errors.password.message}</p>}
            </div>

            <button type="submit" disabled={loading} className="btn btn-primary btn-lg w-full">
              {loading && <Loader2 className="size-4 animate-spin" />}
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <p className="mt-8 text-center text-xs text-muted">
            CEO accounts are created by the system administrator. Staff use the Transport Manager app with Google.
          </p>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
