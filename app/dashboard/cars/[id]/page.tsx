"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useDispatch } from "react-redux";
import { ArrowLeft } from "lucide-react";
import CarDetailContent, { type CarDetail } from "./CarDetailContent";
import { fetchCarById } from "@/app/lib/store/slices/carsSlice";
import type { AppDispatch } from "@/app/lib/store/store";
import { ErrorState } from "@/app/components/ui/EmptyState";
import { Skeleton } from "@/app/components/ui/Controls";
import { useOnDataSynced } from "@/app/lib/live";

export default function CarDetailPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { id } = useParams<{ id: string }>();
  const [car, setCar] = useState<CarDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await dispatch(fetchCarById(id));
    if (fetchCarById.fulfilled.match(res) && res.payload) {
      setCar(res.payload as CarDetail);
      setError(null);
    } else {
      setError(typeof res.payload === "string" ? res.payload : "This vehicle couldn't be loaded.");
    }
    setLoading(false);
  }, [dispatch, id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetch on mount / id change
    void load();
  }, [load]);
  useOnDataSynced(load);

  if (loading && !car) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-6 xl:grid-cols-3">
          <Skeleton className="h-96 xl:col-span-2" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  if (!car) {
    return (
      <div className="card">
        <ErrorState message={error} onRetry={load} />
        <div className="-mt-8 pb-10 text-center">
          <Link href="/dashboard/cars" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-text hover:underline">
            <ArrowLeft className="size-4" /> Back to fleet
          </Link>
        </div>
      </div>
    );
  }

  return <CarDetailContent car={car} onChanged={load} />;
}
