"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  verifyAdminKey,
  isAuthenticated,
  setAdminKey,
  clearAdminKey,
  getAdminKey,
} from "@/lib/license-manager";

interface NavItem {
  id: string;
  label: string;
  href: string;
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Lisensi & Rilis",
    items: [
      { id: "overview", label: "Overview", href: "/dashboard" },
      { id: "licenses", label: "Lisensi & Versi", href: "/dashboard?tab=licenses" },
      { id: "generate", label: "Generate Key", href: "/dashboard?tab=generate" },
    ],
  },
  {
    title: "AI & Billing QRIS",
    items: [
      { id: "ai-billing", label: "AI Berbayar & QRIS", href: "/dashboard?tab=ai-billing" },
      { id: "studio-media", label: "Studio Foto & Video AI", href: "/dashboard?tab=studio-media" },
      { id: "templates", label: "Template Desain HTML", href: "/dashboard?tab=templates" },
      { id: "ai", label: "Provider AI Global", href: "/dashboard?tab=ai" },
    ],
  },
  {
    title: "Operasional & Data",
    items: [
      { id: "diagnostic", label: "Diagnostik & Perbaikan", href: "/dashboard?tab=diagnostic" },
      { id: "backup", label: "Backup & Pemulihan", href: "/dashboard?tab=backup" },
      { id: "wa-gateway", label: "WA Gateway 24/7", href: "/dashboard?tab=wa-gateway" },
      { id: "sheets", label: "Google Sheets", href: "/dashboard?tab=sheets" },
    ],
  },
  {
    title: "Konten & Bantuan",
    items: [
      { id: "tutorials", label: "Video Tutorial", href: "/dashboard?tab=tutorials" },
      { id: "sounds", label: "Suara POS", href: "/dashboard?tab=sounds" },
      { id: "support", label: "Support Center", href: "/dashboard?tab=support" },
    ],
  },
];

export default function DashboardShell({
  children,
  activeTab,
}: {
  children: React.ReactNode;
  activeTab?: string;
}) {
  const [authed, setAuthed] = useState(false);
  const [ready, setReady] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    let active = true;
    (async () => {
      if (!isAuthenticated()) {
        if (active) {
          setAuthed(false);
          setReady(true);
        }
        return;
      }
      try {
        const key = getAdminKey() ?? "";
        const ok = await verifyAdminKey(key);
        if (active) {
          if (!ok) clearAdminKey();
          setAuthed(ok);
          setReady(true);
        }
      } catch {
        if (active) {
          setAuthed(true);
          setReady(true);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-gray-400">
        Memverifikasi sesi admin...
      </div>
    );
  }

  if (!authed) {
    return <LoginScreen onLogin={() => setAuthed(true)} />;
  }

  const tabFromQuery = searchParams.get("tab");
  const effectiveActive =
    activeTab ??
    tabFromQuery ??
    (pathname === "/dashboard/sounds" ? "sounds" : "overview");

  const renderNav = (onSelect?: () => void) => (
    <nav className="space-y-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          <p className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-400">
            {group.title}
          </p>
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const isActive = effectiveActive === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={onSelect}
                  className={`block px-3 py-2 rounded-xl text-sm font-semibold transition-colors ${
                    isActive
                      ? "bg-primary text-white shadow-sm"
                      : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Top Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg text-gray-600 hover:bg-gray-100"
              aria-label="Menu"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-primary flex items-center justify-center">
                <span className="text-white text-sm font-extrabold">N</span>
              </div>
              <div>
                <h1 className="font-bold text-gray-900 text-sm leading-tight">
                  NUSA Admin
                </h1>
                <p className="text-[10px] text-gray-400 leading-tight">
                  Cara Cerdas Kelola Usaha
                </p>
              </div>
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/play"
              className="hidden sm:inline-block text-xs font-semibold text-gray-500 hover:text-gray-800"
            >
              Portal APK
            </Link>
            <button
              onClick={() => {
                clearAdminKey();
                setAuthed(false);
              }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-30 flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-40 w-64 max-w-[80vw] bg-white h-full p-4 overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100">
              <span className="font-bold text-sm text-gray-900">Menu Admin</span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="text-xs text-gray-500 px-2 py-1"
              >
                Tutup
              </button>
            </div>
            {renderNav(() => setMobileMenuOpen(false))}
          </div>
        </div>
      )}

      {/* Main Layout: Sidebar (Desktop) + Content */}
      <div className="max-w-7xl w-full mx-auto px-4 py-6 flex gap-6 flex-1">
        <aside className="hidden lg:block w-56 shrink-0">
          <div className="sticky top-20 bg-white rounded-2xl border border-gray-200 p-3">
            {renderNav()}
          </div>
        </aside>
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}

function LoginScreen({ onLogin }: { onLogin: () => void }) {
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const ok = await verifyAdminKey(key.trim());
      if (ok) {
        setAdminKey(key.trim());
        onLogin();
      } else {
        setError("Admin key salah");
      }
    } catch (err: any) {
      setError(err.message ?? "Gagal memverifikasi");
    }
    setLoading(false);
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-gray-200 p-8 w-full max-w-sm shadow-sm"
      >
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center mx-auto mb-3">
            <span className="text-white text-lg font-extrabold">N</span>
          </div>
          <h1 className="font-bold text-gray-900">NUSA Admin</h1>
          <p className="text-xs text-gray-500 mt-1">
            Masukkan admin key untuk mengelola ekosistem NUSA Kasir
          </p>
        </div>
        <input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="Admin key"
          className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-primary"
          autoFocus
        />
        {error && <p className="text-xs text-red-600 mt-2">{error}</p>}
        <button
          type="submit"
          disabled={loading || !key}
          className="w-full mt-4 py-2.5 bg-primary text-white text-sm font-bold rounded-full hover:opacity-90 disabled:opacity-50 transition-opacity"
        >
          {loading ? "Memverifikasi..." : "Masuk"}
        </button>
      </form>
    </div>
  );
}
