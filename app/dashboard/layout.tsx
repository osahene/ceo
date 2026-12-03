"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "../lib/store/store";
import { toggleSidebar } from "../lib/store/slices/uiSlice";
import { setUser } from "../lib/store/slices/authSlice";
import $axios from "../utils/axiosInstance";
import Sidebar from "../components/shell/Sidebar";
import Topbar from "../components/shell/Topbar";
import OfflineBanner from "../components/shell/OfflineBanner";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const dispatch = useDispatch<AppDispatch>();
  const pathname = usePathname();
  const { sidebarOpen } = useSelector((s: RootState) => s.ui);
  const { isAuthenticated } = useSelector((s: RootState) => s.auth);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // The route guard (proxy.ts) already ensured a session cookie exists. If the
  // locally remembered profile is missing (e.g. storage cleared), fetch it once;
  // a 401 sends the user to sign-in (see axiosInstance).
  useEffect(() => {
    if (isAuthenticated) return;
    $axios
      .get("/account/me/")
      .then((res) => dispatch(setUser(res.data)))
      .catch(() => {});
  }, [isAuthenticated, dispatch]);

  // Close the mobile drawer whenever the route changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    if (mobileNavOpen) setMobileNavOpen(false);
  }

  if (!isAuthenticated) return null;

  const collapsed = !sidebarOpen;

  return (
    <div className="min-h-dvh" style={{ "--sidebar-w": collapsed ? "72px" : "256px" } as React.CSSProperties}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[80] focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <Sidebar
        collapsed={collapsed}
        onToggleCollapsed={() => dispatch(toggleSidebar())}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />
      <div className={`flex min-h-dvh flex-col transition-[padding] duration-200 ${collapsed ? "lg:pl-[72px]" : "lg:pl-64"}`}>
        <Topbar onOpenMobileNav={() => setMobileNavOpen(true)} />
        <OfflineBanner />
        <main id="main" className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
