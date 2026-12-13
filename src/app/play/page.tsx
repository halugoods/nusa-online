"use client";

import { useEffect, useState, useMemo, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { VariantLiveRelease } from "@/app/api/releases/route";

interface AppMeta {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  categoryName: string;
  tagline: string;
  description: string;
  logo: string;
  themeColor: string;
  packageName: string;
  features: string[];
}

const VARIANT_CATALOG: AppMeta[] = [
  {
    id: "nusa-kelontong",
    slug: "kelontong",
    name: "NUSA Kelontong",
    shortName: "Kelontong",
    categoryName: "Toko & Grosir",
    tagline: "Kasir toko kelontong, sembako, minimarket, dan grosir multi-satuan.",
    description:
      "Dirancang untuk transaksi cepat harian: scan barcode kamera/Bluetooth, multi-satuan (pcs/renteng/dus), harga grosir bertingkat, stok opname, kasbon pelanggan, dan laporan laba bersih.",
    logo: "/icons/variants/kelontong.png",
    themeColor: "#F97316",
    packageName: "com.nusa.kelontong",
    features: [
      "Scan barcode kamera, USB & Bluetooth",
      "Multi-satuan (pcs, renteng, dus) & harga grosir",
      "Pengingat stok menipis & valuasi nilai aset stok",
      "Pencatatan piutang pelanggan & setoran mitra UMKM",
    ],
  },
  {
    id: "nusa-fnb",
    slug: "fnb",
    name: "NUSA F&B",
    shortName: "F&B / Kafe",
    categoryName: "Kuliner & Kafe",
    tagline: "Kasir restoran, kafe, warung kopi, manajemen meja, dan split bill per item.",
    description:
      "Kelola meja dine-in/takeaway, cetak tiket dapur & bar terpisah, split bill per item atau patungan, varian menu (topping/level), dan pembayaran QRIS otomatis.",
    logo: "/icons/variants/fnb.png",
    themeColor: "#DC2626",
    packageName: "com.nusa.fnb",
    features: [
      "Manajemen meja, open bill & split bill per item",
      "Cetak struk dapur & bar terpisah (Kitchen Printer)",
      "Varian, topping, dan modifier tanpa batas",
      "QRIS otomatis dengan poin member & toko online",
    ],
  },
  {
    id: "nusa-laundry",
    slug: "laundry",
    name: "NUSA Laundry",
    shortName: "Laundry",
    categoryName: "Jasa Laundry",
    tagline: "Kasir laundry kiloan, satuan, sepatu, tracking status & label rak.",
    description:
      "Lacak setiap cucian dari Antre, Cuci, Kering, Setrika hingga Siap Ambil, lengkap dengan nomor rak penyimpanan, bobot desimal, dan info WhatsApp pelanggan.",
    logo: "/icons/variants/laundry.png",
    themeColor: "#EC4899",
    packageName: "com.nusa.laundry",
    features: [
      "Pelacakan 5 tahap proses cucian",
      "Input bobot desimal & cetak label nomor rak",
      "Kirim info status cucian via WhatsApp",
      "Paket deposit & member pelanggan tetap",
    ],
  },
  {
    id: "nusa-bengkel",
    slug: "bengkel",
    name: "NUSA Bengkel",
    shortName: "Bengkel",
    categoryName: "Otomotif",
    tagline: "Kasir bengkel motor/mobil, plat nomor, komisi mekanik & sparepart.",
    description:
      "Catat plat nomor & riwayat servis kendaraan, pisahkan ongkos jasa mekanik dengan harga sparepart, hitung komisi montir otomatis, dan pantau stok oli.",
    logo: "/icons/variants/bengkel.png",
    themeColor: "#D97706",
    packageName: "com.nusa.bengkel",
    features: [
      "Riwayat servis per nomor polisi kendaraan",
      "Pemisahan nota ongkos jasa & sparepart",
      "Perhitungan komisi mekanik otomatis",
      "Stok sparepart & peringatan stok menipis",
    ],
  },
  {
    id: "nusa-salon",
    slug: "salon",
    name: "NUSA Salon",
    shortName: "Salon & Barber",
    categoryName: "Kecantikan",
    tagline: "Kasir barbershop, salon, dan spa dengan antrean & komisi kapster.",
    description:
      "Atur jadwal booking perawatan, pilih kapster/terapis per layanan, hitung komisi otomatis, serta paket bundling perawatan dan membership pelanggan.",
    logo: "/icons/variants/salon.png",
    themeColor: "#2563EB",
    packageName: "com.nusa.salon",
    features: [
      "Pemilihan kapster / stylist per transaksi",
      "Komisi kapster persentase atau nominal",
      "Manajemen booking jadwal & antrean",
      "Paket perawatan & poin member",
    ],
  },
  {
    id: "nusa-apotek",
    slug: "apotek",
    name: "NUSA Apotek",
    shortName: "Apotek",
    categoryName: "Farmasi",
    tagline: "Kasir apotek & toko obat dengan pantau kadaluarsa dan nomor batch.",
    description:
      "Peringatan dini tanggal kadaluarsa obat, pencatatan nomor batch, obat resep dokter & racikan, serta kontrol stok multi-kemasan (strip/botol/box).",
    logo: "/icons/variants/apotek.png",
    themeColor: "#10B981",
    packageName: "com.nusa.apotek",
    features: [
      "Peringatan kadaluarsa & pencatatan nomor batch",
      "Dukungan resep dokter & obat racikan",
      "Multi-kemasan (tablet, strip, botol, box)",
      "Laporan obat cepat laku & lambat laku",
    ],
  },
  {
    id: "nusa-fotocopy",
    slug: "fotocopy",
    name: "NUSA Fotocopy",
    shortName: "Fotocopy & ATK",
    categoryName: "Percetakan",
    tagline: "Kasir fotocopy, percetakan, jilid, laminating, dan ribuan stok ATK.",
    description:
      "Kalkulasi cepat harga cetak per lembar (hitam putih/warna), ukuran kertas A4/F4/A3, jilid & laminating, serta katalog ATK dengan scan barcode.",
    logo: "/icons/variants/fotocopy.png",
    themeColor: "#7C3AED",
    packageName: "com.nusa.fotocopy",
    features: [
      "Kalkulator cetak per lembar, jilid & laminating",
      "Daftar harga kertas & finishing lengkap",
      "Stok ATK dengan scanner barcode cepat",
      "Catatan order cetak & pengambilan dokumen",
    ],
  },
  {
    id: "nusa-servis",
    slug: "servis",
    name: "NUSA Servis",
    shortName: "Servis HP",
    categoryName: "Elektronik",
    tagline: "Kasir servis HP, laptop & elektronik dengan nota barcode & garansi.",
    description:
      "Cetak tanda terima unit ber-barcode, pantau progres teknisi (Masuk, Cek, Tunggu Part, Selesai, Diambil), catat garansi, dan pisahkan laba jasa vs part.",
    logo: "/icons/variants/servis.png",
    themeColor: "#0F172A",
    packageName: "com.nusa.servis",
    features: [
      "Tanda terima servis dengan barcode unik",
      "Tracking 5 status pengerjaan unit",
      "Pencatatan masa garansi & riwayat kerusakan",
      "Pemisahan pendapatan jasa teknisi & sparepart",
    ],
  },
];

function formatReleaseDate(iso: string | null): string {
  if (!iso) return "Terbaru";
  try {
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "Terbaru";
  }
}

function PlayPortalContent() {
  const searchParams = useSearchParams();
  const paramProduct = (searchParams.get("product") || searchParams.get("p") || "").toLowerCase();
  const paramBuild = parseInt(searchParams.get("build") || searchParams.get("b") || "0", 10);

  const [releases, setReleases] = useState<Record<string, VariantLiveRelease>>({});
  const [loading, setLoading] = useState(true);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/releases");
        const data = await res.json();
        if (active && Array.isArray(data.releases)) {
          const map: Record<string, VariantLiveRelease> = {};
          for (const r of data.releases as VariantLiveRelease[]) {
            map[r.id] = r;
          }
          setReleases(map);
          setSyncedAt(data.syncedAt ?? null);
        }
      } catch {
        // Fallback links still work
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!paramProduct) return;
    const match = VARIANT_CATALOG.find(
      (a) => a.id === paramProduct || a.slug === paramProduct,
    );
    if (match) setSelectedId(match.id);
  }, [paramProduct]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? VARIANT_CATALOG.filter(
          (a) =>
            a.name.toLowerCase().includes(q) ||
            a.categoryName.toLowerCase().includes(q) ||
            a.tagline.toLowerCase().includes(q),
        )
      : [...VARIANT_CATALOG];
    if (paramProduct) {
      list.sort((a, b) => {
        const am = a.id === paramProduct || a.slug === paramProduct ? 1 : 0;
        const bm = b.id === paramProduct || b.slug === paramProduct ? 1 : 0;
        return bm - am;
      });
    }
    return list;
  }, [search, paramProduct]);

  const selectedMeta = selectedId
    ? VARIANT_CATALOG.find((a) => a.id === selectedId) ?? null
    : null;

  function triggerDownload(appId: string, edition: "pro" | "lite") {
    const rel = releases[appId];
    const asset = edition === "pro" ? rel?.proApk : rel?.liteApk;
    const fallbackFile = edition === "pro" ? `${appId}.apk` : `${appId}_lite.apk`;
    const url =
      asset?.url ||
      `https://github.com/halugoods/${appId}/releases/latest/download/${fallbackFile}`;

    const key = `${appId}-${edition}`;
    setDownloadingKey(key);
    const a = document.createElement("a");
    a.href = url;
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => setDownloadingKey((prev) => (prev === key ? null : prev)), 2200);
  }

  function isUpdateNeeded(appId: string): boolean {
    const meta = VARIANT_CATALOG.find((a) => a.id === appId);
    if (!meta || !paramProduct || paramBuild <= 0) return false;
    const isTarget = meta.id === paramProduct || meta.slug === paramProduct;
    const liveBuild = releases[appId]?.build ?? 0;
    return isTarget && liveBuild > paramBuild;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased pb-20">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            onClick={() => setSelectedId(null)}
            className="flex items-center gap-3 text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center font-extrabold text-sm shadow-sm">
              N
            </div>
            <div>
              <p className="text-sm font-extrabold text-slate-900 leading-tight">
                NUSA App Portal
              </p>
              <p className="text-[11px] text-slate-500 leading-tight">
                Cara Cerdas Kelola Usaha · Rilis Resmi Android
              </p>
            </div>
          </button>

          <div className="hidden md:flex flex-1 max-w-md items-center gap-2 bg-slate-100 rounded-full px-4 py-2 border border-transparent focus-within:bg-white focus-within:border-emerald-500 transition-all">
            <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <circle cx="11" cy="11" r="8" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari varian usaha (Kelontong, F&B, Apotek...)"
              className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
            />
          </div>

          <div className="flex items-center gap-2.5">
            {paramBuild > 0 && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                Terpasang: +{paramBuild}
              </span>
            )}
            <Link
              href="/"
              className="px-3.5 py-1.5 rounded-full border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Beranda
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6">
        {/* Mobile search */}
        {!selectedMeta && (
          <div className="md:hidden mb-5">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari varian usaha..."
              className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm outline-none focus:border-emerald-500"
            />
          </div>
        )}

        {/* Detail View */}
        {selectedMeta ? (
          <DetailView
            meta={selectedMeta}
            release={releases[selectedMeta.id]}
            loading={loading}
            updateNeeded={isUpdateNeeded(selectedMeta.id)}
            downloadingKey={downloadingKey}
            onBack={() => setSelectedId(null)}
            onDownload={triggerDownload}
          />
        ) : (
          <>
            {/* Top summary banner */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold mb-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Tersinkron Otomatis dari GitHub Releases
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  Unduh NUSA Kasir Resmi (Android APK)
                </h1>
                <p className="text-sm text-slate-500 mt-1 max-w-2xl">
                  Pilih varian sesuai bidang usaha Anda. Tersedia edisi <strong>Pro</strong> (Cloud Sync, Toko Online, AI &amp; QRIS Otomatis) dan <strong>Lite</strong> (100% Offline, tanpa biaya cloud).
                </p>
              </div>
              {syncedAt && (
                <div className="text-xs text-slate-400 sm:text-right shrink-0">
                  Sinkron terakhir
                  <p className="font-semibold text-slate-600 mt-0.5">
                    {new Date(syncedAt).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    WIB
                  </p>
                </div>
              )}
            </div>

            {/* 8-Variant Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.map((app) => {
                const rel = releases[app.id];
                const needUpd = isUpdateNeeded(app.id);
                const proBusy = downloadingKey === `${app.id}-pro`;
                const liteBusy = downloadingKey === `${app.id}-lite`;

                return (
                  <div
                    key={app.id}
                    className={`bg-white rounded-3xl border p-5 flex flex-col justify-between transition-all hover:shadow-md ${
                      needUpd ? "border-emerald-400 ring-2 ring-emerald-100" : "border-slate-200"
                    }`}
                  >
                    <div>
                      <div className="flex items-start gap-4">
                        <button
                          onClick={() => setSelectedId(app.id)}
                          className="w-16 h-16 rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center"
                        >
                          <img
                            src={app.logo}
                            alt={app.name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = "none";
                            }}
                          />
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <button
                              onClick={() => setSelectedId(app.id)}
                              className="text-base font-extrabold text-slate-900 hover:text-emerald-700 text-left truncate"
                            >
                              {app.name}
                            </button>
                            <span className="shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">
                              {loading ? "..." : rel?.tag ?? "Terbaru"}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-slate-400 mt-0.5">
                            {app.categoryName} ·{" "}
                            {rel?.publishedAt ? formatReleaseDate(rel.publishedAt) : "Rilis Resmi"}
                          </p>
                          <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                            {app.tagline}
                          </p>
                        </div>
                      </div>

                      {needUpd && (
                        <div className="mt-3 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                          Pembaruan tersedia: build +{paramBuild} → +{rel?.build}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => triggerDownload(app.id, "pro")}
                        className="flex-1 min-w-[130px] px-4 py-2.5 rounded-xl text-xs font-bold text-white transition-colors"
                        style={{ backgroundColor: app.themeColor }}
                      >
                        {proBusy
                          ? "Mengunduh..."
                          : `Unduh Pro${rel?.proApk?.sizeLabel ? ` (${rel.proApk.sizeLabel})` : ""}`}
                      </button>
                      {(!rel || rel.liteApk) && (
                        <button
                          onClick={() => triggerDownload(app.id, "lite")}
                          className="flex-1 min-w-[120px] px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
                        >
                          {liteBusy
                            ? "Mengunduh..."
                            : `Unduh Lite${rel?.liteApk?.sizeLabel ? ` (${rel.liteApk.sizeLabel})` : ""}`}
                        </button>
                      )}
                      <button
                        onClick={() => setSelectedId(app.id)}
                        className="px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-900 hover:bg-slate-50"
                      >
                        Detail
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function DetailView({
  meta,
  release,
  loading,
  updateNeeded,
  downloadingKey,
  onBack,
  onDownload,
}: {
  meta: AppMeta;
  release?: VariantLiveRelease;
  loading: boolean;
  updateNeeded: boolean;
  downloadingKey: string | null;
  onBack: () => void;
  onDownload: (appId: string, edition: "pro" | "lite") => void;
}) {
  const proBusy = downloadingKey === `${meta.id}-pro`;
  const liteBusy = downloadingKey === `${meta.id}-lite`;

  return (
    <div className="space-y-6">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
        Semua Varian NUSA
      </button>

      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="w-20 h-20 rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden shrink-0">
            <img src={meta.logo} alt={meta.name} className="w-full h-full object-cover" />
          </div>
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold text-slate-900">{meta.name}</h1>
              <span className="px-3 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                {loading ? "Memuat versi..." : release?.tag ?? "Terbaru"}
              </span>
              {updateNeeded && (
                <span className="px-3 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                  Update Tersedia
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {meta.categoryName} · Paket <code className="font-mono">{meta.packageName}</code> · Rilis{" "}
              {formatReleaseDate(release?.publishedAt ?? null)}
            </p>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">{meta.description}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <button
            onClick={() => onDownload(meta.id, "pro")}
            className="w-full py-3.5 px-5 rounded-2xl text-sm font-bold text-white shadow-sm hover:opacity-95 transition-opacity flex items-center justify-center gap-2"
            style={{ backgroundColor: meta.themeColor }}
          >
            <span>
              {proBusy
                ? "Menyiapkan APK Pro..."
                : `Unduh ${meta.name} Pro${release?.proApk?.sizeLabel ? ` (${release.proApk.sizeLabel})` : ""}`}
            </span>
          </button>
          {(!release || release.liteApk) && (
            <button
              onClick={() => onDownload(meta.id, "lite")}
              className="w-full py-3.5 px-5 rounded-2xl text-sm font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center justify-center gap-2"
            >
              <span>
                {liteBusy
                  ? "Menyiapkan APK Lite..."
                  : `Unduh ${meta.name} Lite${release?.liteApk?.sizeLabel ? ` (${release.liteApk.sizeLabel})` : ""}`}
              </span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
          <div>
            <h2 className="text-sm font-bold text-slate-900 mb-3">Fitur Utama</h2>
            <ul className="space-y-2 text-sm text-slate-600">
              {meta.features.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <span className="text-emerald-600 font-bold mt-0.5">•</span>
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-900">Catatan Pembaruan Terbaru</h2>
              {release?.releaseUrl && (
                <a
                  href={release.releaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  Lihat di GitHub
                </a>
              )}
            </div>
            {release?.changelog && release.changelog.length > 0 ? (
              <ul className="space-y-2 text-sm text-slate-600">
                {release.changelog.map((line, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-slate-400 font-bold mt-0.5">–</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">
                Peningkatan stabilitas kasir, sinkronisasi perangkat, dan performa printer thermal.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PlayPortalPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-sm text-slate-400">Memuat NUSA App Portal...</div>}>
      <PlayPortalContent />
    </Suspense>
  );
}
