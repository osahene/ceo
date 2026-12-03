import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "react-hot-toast";
import "./globals.css";
import { StoreProvider } from "./lib/store/StoreProvider";
import { themeInitScript } from "./lib/theme";
import AppRuntime from "./components/pwa/AppRuntime";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: {
    default: "YOS Rentals · Executive Console",
    template: "%s · YOS Rentals",
  },
  description: "Executive oversight for YOS Car Rentals: live operations, fleet, bookings, customers, staff and finance.",
  applicationName: "YOS Executive",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "YOS Executive" },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f6f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0f17" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className={inter.variable}>
      <body className="min-h-dvh antialiased">
        {/* Runs before first paint so the saved theme never flashes. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} suppressHydrationWarning />
        <StoreProvider>{children}</StoreProvider>
        <AppRuntime />
        <Toaster
          position="top-center"
          toastOptions={{
            duration: 4000,
            style: {
              background: "var(--surface)",
              color: "var(--foreground)",
              border: "1px solid var(--border)",
              fontSize: "14px",
              boxShadow: "0 10px 30px rgb(0 0 0 / 0.12)",
            },
          }}
        />
      </body>
    </html>
  );
}
