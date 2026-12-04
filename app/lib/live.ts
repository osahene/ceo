"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import $axios from "@/app/utils/axiosInstance";
import { DATA_SYNCED_EVENT } from "./offline/outbox";

export type LiveBookingRow = {
  id: string;
  reference: string;
  customer: string;
  customer_phone: string;
  car: string;
  license_plate: string;
  start_date: string;
  end_date: string;
  status: string;
  payment_status: string;
  total_amount: number;
  amount_paid: number;
  days_overdue: number;
  created_at: string;
};

export type FleetAlert = {
  level: "danger" | "warning";
  kind: string;
  car_id: string;
  car: string;
  license_plate: string;
  title: string;
  detail?: string;
  date?: string | null;
};

export type LiveOverview = {
  generated_at: string;
  fleet: { total: number; by_status: Record<string, number>; on_rent: number; utilisation: number };
  /** Cash received from customers (net of refunds), by the day it was received. */
  revenue: { today: number; month_to_date: number; previous_period: number; outstanding: number; outstanding_count: number; basis?: string };
  bookings: {
    active_rentals: number;
    pickups_today: number;
    returns_today: number;
    overdue: number;
    created_today: number;
    month_to_date: number;
    previous_period: number;
    by_status: Record<string, number>;
  };
  people: { customers_total: number; customers_new_mtd: number; staff_active: number; drivers_active: number; drivers_on_duty: number };
  alerts: {
    overdue: LiveBookingRow[];
    returns_today: LiveBookingRow[];
    pickups_today: LiveBookingRow[];
    insurance_expiring: { id: string; car_id: string; car: string; license_plate: string; insurer: string; end_date: string; days_left: number }[];
    insurance_expired_count: number;
    /** Most urgent fleet issues: insurance, roadworthy, servicing, late garage jobs, open incidents. */
    fleet?: FleetAlert[];
    fleet_danger_count?: number;
    fleet_warning_count?: number;
  };
  recent_bookings: LiveBookingRow[];
};

type LiveState = {
  data: LiveOverview | null;
  error: string | null;
  loading: boolean;
  /** When the data on screen was produced (cache time when offline). */
  fetchedAt: number | null;
  fromCache: boolean;
  unauthorized: boolean;
};

export const LIVE_POLL_MS = 30_000;

let state: LiveState = { data: null, error: null, loading: false, fetchedAt: null, fromCache: false, unauthorized: false };
const serverState = state;
const listeners = new Set<() => void>();
let subscribers = 0;
let timer: number | undefined;
let inflight: Promise<void> | null = null;

function set(patch: Partial<LiveState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function refreshLive() {
  if (inflight) return inflight;
  set({ loading: true });
  inflight = $axios
    .get<LiveOverview>("/dashboard/live/")
    .then((res) => {
      const cachedAt = (res.headers as Record<string, string> | undefined)?.["x-yos-offline-copy"];
      set({
        data: res.data,
        error: null,
        unauthorized: false,
        fromCache: Boolean(cachedAt),
        fetchedAt: cachedAt ? Number(cachedAt) : Date.now(),
      });
    })
    .catch((err) => {
      const status = err?.response?.status;
      const unauthorized = status === 401 || status === 403;
      set({
        unauthorized,
        error: unauthorized
          ? "Your session has expired. Sign in again to see live figures."
          : "Couldn't reach the server. Live figures will update when the connection returns.",
      });
    })
    .finally(() => {
      inflight = null;
      set({ loading: false });
    });
  return inflight;
}

const tick = () => {
  if (document.visibilityState === "visible") void refreshLive();
};

function start() {
  void refreshLive();
  timer = window.setInterval(tick, LIVE_POLL_MS);
  window.addEventListener("focus", tick);
  window.addEventListener("online", tick);
  window.addEventListener(DATA_SYNCED_EVENT, tick);
  document.addEventListener("visibilitychange", tick);
}

function stop() {
  window.clearInterval(timer);
  window.removeEventListener("focus", tick);
  window.removeEventListener("online", tick);
  window.removeEventListener(DATA_SYNCED_EVENT, tick);
  document.removeEventListener("visibilitychange", tick);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Shared, auto-refreshing snapshot of the business. Polling runs while any component uses it. */
export function useLiveOverview() {
  useEffect(() => {
    subscribers += 1;
    if (subscribers === 1) start();
    return () => {
      subscribers -= 1;
      if (subscribers === 0) stop();
    };
  }, []);
  return useSyncExternalStore(subscribe, () => state, () => serverState);
}

/** Re-render every `ms` so relative times ("12s ago") stay current. */
export function useNow(ms = 10_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

/** Run `callback` after offline changes have been synced to the server. */
export function useOnDataSynced(callback: () => void) {
  useEffect(() => {
    window.addEventListener(DATA_SYNCED_EVENT, callback);
    return () => window.removeEventListener(DATA_SYNCED_EVENT, callback);
  }, [callback]);
}
