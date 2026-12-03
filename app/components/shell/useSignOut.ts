"use client";

import { useCallback } from "react";
import { useDispatch } from "react-redux";
import { useRouter } from "next/navigation";
import type { AppDispatch } from "@/app/lib/store/store";
import { logout, logoutUser } from "@/app/lib/store/slices/authSlice";
import { clearOfflineData } from "@/app/lib/offline/outbox";
import { getNetworkState } from "@/app/lib/offline/status";

/**
 * Signs out and wipes business data cached on this device.
 * Warns first if there are offline changes that haven't synced yet.
 */
export function useSignOut() {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();

  return useCallback(async () => {
    const pending = getNetworkState().outbox.length;
    if (
      pending > 0 &&
      !confirm(
        `You have ${pending} change${pending === 1 ? "" : "s"} that haven't synced yet. Signing out will discard ${
          pending === 1 ? "it" : "them"
        }. Sign out anyway?`
      )
    ) {
      return;
    }
    try {
      await dispatch(logoutUser()).unwrap();
    } catch {
      /* offline or server error - still clear the local session */
    }
    dispatch(logout());
    await clearOfflineData();
    router.replace("/auth/login");
  }, [dispatch, router]);
}
