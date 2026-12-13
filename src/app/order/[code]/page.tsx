"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams } from "next/navigation";

const CLOUD_BASE =
  process.env.NEXT_PUBLIC_NUSA_CLOUD_URL ||
  "https://nusa-cloud.halugoods-indonesia.workers.dev";

interface OrderItem {
  product_id?: number;
  name: string;
  qty: number;
  price: number;
  note?: string;
}

interface OrderLinkData {
  code: string;
  store_name: string;
  store_phone: string;
  store_address: string;
  store_logo_url: string;
  brand_color: string;
  mode: "catalog_items" | "quick_bill";
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  customer_note: string;
  items: OrderItem[];
  subtotal: number;
  unique_code: number;
  total_payable: number;
  qris_static: string;
  status: "pending" | "paid" | "cancelled_timeout" | "cancelled";
  fulfillment_status: "menunggu_bayar" | "diproses" | "siap" | "selesai";
  created_at_ms: number;
  expires_at_ms: number;
  paid_at?: string;
  paid_tx_id?: string;
}

// EMVCo CRC-16/CCITT-FALSE
function crc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= (input.charCodeAt(i) & 0xff) << 8;
    for (let b = 0; b < 8; b++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function makeDynamicQris(staticQris: string, amount: number, refLabel?: string): string {
  let q = (staticQris || "").trim();
  if (!q || amount <= 0) return "";
  const crcIdx = q.lastIndexOf("6304");
  if (crcIdx !== -1) q = q.slice(0, crcIdx);
  q = q.replace("010211", "010212");

  // Remove existing tag 54 if present
  let out = "";
  let i = 0;
  while (i + 4 <= q.length) {
    const tag = q.slice(i, i + 2);
    const len = parseInt(q.slice(i + 2, i + 4), 10);
    if (isNaN(len) || i + 4 + len > q.length) {
      out += q.slice(i);
      break;
    }
    if (tag !== "54") out += q.slice(i, i + 4 + len);
    i += 4 + len;
  }

  const amtStr = String(Math.round(amount));
  const tag54 = `54${String(amtStr.length).padStart(2, "0")}${amtStr}`;
  const idx58 = out.indexOf("5802ID");
  let body = idx58 !== -1 ? out.slice(0, idx58) + tag54 + out.slice(idx58) : out + tag54;

  // Optional EMVCo Tag 62-05 Reference Label if no Tag 62 exists
  if (refLabel && !body.includes("62")) {
    const clean = refLabel.replace(/[^A-Za-z0-9\-_]/g, "").slice(0, 20);
    if (clean) {
      const sub05 = `05${String(clean.length).padStart(2, "0")}${clean}`;
      body += `62${String(sub05.length).padStart(2, "0")}${sub05}`;
    }
  }

  const withCrc = `${body}6304`;
  return `${withCrc}${crc16Ccitt(withCrc)}`;
}

function fmtRp(n: number): string {
  return "Rp " + Math.round(n || 0).toLocaleString("id-ID");
}

function formatCountdown(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function cleanWaPhone(phone: string): string {
  const d = (phone || "").replace(/\D/g, "");
  if (d.startsWith("0")) return "62" + d.slice(1);
  if (d.startsWith("8")) return "62" + d;
  return d;
}

export default function OrderLinkPage() {
  const params = useParams<{ code: string }>();
  const code = String(params?.code ?? "").toUpperCase();

  const [order, setOrder] = useState<OrderLinkData | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(600);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [buyerName, setBuyerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [buyerAddress, setBuyerAddress] = useState("");
  const [buyerNote, setBuyerNote] = useState("");
  const [buyerInit, setBuyerInit] = useState(false);
  const [savingInfo, setSavingInfo] = useState(false);
  const [infoSaved, setInfoSaved] = useState(false);

  const fetchOrder = useCallback(async () => {
    if (!code) return;
    try {
      const res = await fetch(`${CLOUD_BASE}/api/order-links/get?code=${encodeURIComponent(code)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok || !data?.order) {
        setError(data?.error || "Order Link tidak ditemukan.");
        setLoading(false);
        return;
      }
      const ord: OrderLinkData = data.order;
      setOrder(ord);
      setRemainingSec(Number(data.remaining_seconds ?? 0));
      if (!buyerInit) {
        setBuyerName(ord.customer_name || "");
        setBuyerPhone(ord.customer_phone || "");
        setBuyerAddress(ord.customer_address || "");
        setBuyerNote(ord.customer_note || "");
        setBuyerInit(true);
      }
      setError(null);
    } catch {
      setError("Gagal memuat data pesanan. Periksa koneksi internet Anda.");
    } finally {
      setLoading(false);
    }
  }, [code, buyerInit]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  // Local 1s countdown ticker + 4s server poll while pending or paid-in-progress
  useEffect(() => {
    if (!order) return;
    if (order.status === "cancelled_timeout" || order.status === "cancelled") return;

    const tick = setInterval(() => {
      if (order.status === "pending") {
        setRemainingSec((prev) => {
          if (prev <= 1) {
            fetchOrder();
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    const poll = setInterval(() => {
      if (order.status === "pending" || (order.status === "paid" && order.fulfillment_status !== "selesai")) {
        fetchOrder();
      }
    }, 4500);

    return () => {
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [order, fetchOrder]);

  const dynamicQris = useMemo(() => {
    if (!order || order.status !== "pending" || !order.qris_static) return "";
    return makeDynamicQris(order.qris_static, order.total_payable, order.code);
  }, [order]);

  async function handleSaveBuyerInfo(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;
    setSavingInfo(true);
    setInfoSaved(false);
    try {
      await fetch(`${CLOUD_BASE}/api/order-links/update_buyer_info`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: order.code,
          customer_name: buyerName,
          customer_phone: buyerPhone,
          customer_address: buyerAddress,
          customer_note: buyerNote,
        }),
      });
      setInfoSaved(true);
    } finally {
      setSavingInfo(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-500">Memuat halaman pembayaran...</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-sm w-full bg-white rounded-2xl shadow-sm border border-slate-200 p-6 text-center space-y-3">
          <h1 className="text-lg font-bold text-slate-900">Tautan Tidak Tersedia</h1>
          <p className="text-sm text-slate-500">{error || "Pesanan tidak ditemukan."}</p>
        </div>
      </div>
    );
  }

  const brand = order.brand_color || "#10B981";
  const waNum = cleanWaPhone(order.store_phone);
  const waReorderText = encodeURIComponent(
    `Halo ${order.store_name}, saya ingin pesan lagi seperti pesanan ${order.code}: ${order.items
      .map((i) => `${i.qty}x ${i.name}`)
      .join(", ")}`,
  );

  const steps = [
    { key: "diproses", label: "Diproses" },
    { key: "siap", label: "Siap Diambil" },
    { key: "selesai", label: "Selesai" },
  ];
  const activeStepIdx = steps.findIndex((s) => s.key === order.fulfillment_status);

  return (
    <div className="min-h-screen bg-slate-50 py-6 px-4">
      <div className="max-w-md mx-auto space-y-4">
        {/* Store Header with Brand Kit */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-3.5 shadow-sm">
          {order.store_logo_url ? (
            <img
              src={order.store_logo_url}
              alt={order.store_name}
              className="w-12 h-12 rounded-xl object-cover border border-slate-100 shrink-0"
            />
          ) : (
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-lg shrink-0"
              style={{ backgroundColor: brand }}
            >
              {order.store_name.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="font-bold text-slate-900 truncate">{order.store_name}</h1>
            {order.store_address && (
              <p className="text-xs text-slate-500 truncate">{order.store_address}</p>
            )}
            <p className="text-[11px] font-mono text-slate-400 mt-0.5">Kode: {order.code}</p>
          </div>
        </div>

        {/* Status Banner */}
        {order.status === "pending" && (
          <div
            className="rounded-2xl p-4 text-white flex items-center justify-between shadow-sm"
            style={{ backgroundColor: remainingSec <= 120 ? "#DC2626" : brand }}
          >
            <div>
              <p className="text-xs uppercase tracking-wider opacity-90 font-semibold">
                Selesaikan Pembayaran Dalam
              </p>
              <p className="text-xs opacity-85 mt-0.5">
                Lewat 10 menit pesanan batal otomatis
              </p>
            </div>
            <div className="text-2xl font-mono font-bold tabular-nums bg-black/20 px-3 py-1.5 rounded-xl">
              {formatCountdown(remainingSec)}
            </div>
          </div>
        )}

        {order.status === "cancelled_timeout" && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-5 text-center space-y-3">
            <div className="inline-flex items-center px-3 py-1 rounded-full bg-red-100 text-red-700 text-xs font-bold">
              Dibatalkan Otomatis
            </div>
            <h2 className="text-base font-bold text-red-900">
              Batas Waktu Pembayaran 10 Menit Habis
            </h2>
            <p className="text-xs text-red-700 leading-relaxed">
              Demi keamanan, kode QRIS sudah dikunci dan pesanan tidak dicatat ke kasir.
              Silakan minta tautan pesanan baru ke toko jika masih ingin memesan.
            </p>
            {waNum && (
              <a
                href={`https://wa.me/${waNum}?text=${waReorderText}`}
                target="_blank"
                rel="noreferrer"
                className="inline-block w-full py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold"
              >
                Minta Link Baru via WhatsApp
              </a>
            )}
          </div>
        )}

        {order.status === "paid" && (
          <div className="bg-white border border-emerald-200 rounded-2xl p-5 space-y-4 shadow-sm">
            <div className="text-center space-y-1">
              <div className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">
                Pembayaran Lunas Terverifikasi
              </div>
              <h2 className="text-lg font-bold text-slate-900">Struk Digital Resmi</h2>
              <p className="text-xs text-slate-500">
                Total dibayar: <strong className="text-slate-800">{fmtRp(order.total_payable)}</strong>
              </p>
            </div>

            {/* Live Order Status Tracker */}
            <div className="pt-2">
              <p className="text-xs font-semibold text-slate-600 mb-2">Status Pesanan Live</p>
              <div className="grid grid-cols-3 gap-2">
                {steps.map((s, idx) => {
                  const done = idx <= (activeStepIdx < 0 ? 0 : activeStepIdx);
                  return (
                    <div
                      key={s.key}
                      className={`rounded-xl p-2.5 text-center border text-xs font-semibold ${
                        done
                          ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                          : "bg-slate-50 border-slate-200 text-slate-400"
                      }`}
                    >
                      {s.label}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold"
              >
                Simpan / Cetak Struk
              </button>
              {waNum && (
                <a
                  href={`https://wa.me/${waNum}?text=${waReorderText}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 py-2.5 rounded-xl text-white text-xs font-semibold text-center"
                  style={{ backgroundColor: brand }}
                >
                  Pesan Lagi
                </a>
              )}
            </div>
          </div>
        )}

        {/* Order Summary */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">
            {order.mode === "quick_bill" ? "Rincian Tagihan" : "Daftar Pesanan"}
          </h2>
          <div className="divide-y divide-slate-100">
            {order.items.map((item, idx) => (
              <div key={idx} className="py-2 flex items-start justify-between gap-2 text-sm">
                <div>
                  <p className="font-medium text-slate-800">
                    {item.qty}× {item.name}
                  </p>
                  {item.note && <p className="text-xs text-slate-400">{item.note}</p>}
                </div>
                <p className="font-semibold text-slate-900 shrink-0">
                  {fmtRp(item.qty * item.price)}
                </p>
              </div>
            ))}
          </div>
          <div className="border-t border-slate-100 pt-2.5 space-y-1 text-xs">
            <div className="flex justify-between text-slate-500">
              <span>Subtotal</span>
              <span>{fmtRp(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Kode Unik Verifikasi (2 Digit)</span>
              <span>+{fmtRp(order.unique_code)}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-slate-900 pt-1">
              <span>Total Bayar</span>
              <span style={{ color: brand }}>{fmtRp(order.total_payable)}</span>
            </div>
          </div>
        </div>

        {/* Dynamic QRIS Section (ONLY while pending & within 10 minutes!) */}
        {order.status === "pending" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 text-center space-y-3 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">Scan QRIS Untuk Bayar</h2>
            {dynamicQris ? (
              <>
                <div className="inline-block p-3 bg-white rounded-2xl border border-slate-200 shadow-inner">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=12&data=${encodeURIComponent(
                      dynamicQris,
                    )}`}
                    alt="QRIS Pembayaran"
                    className="w-56 h-56 mx-auto"
                  />
                </div>
                <p className="text-xs text-slate-500">
                  Bayar tepat <strong className="text-slate-900">{fmtRp(order.total_payable)}</strong> via GoPay, OVO, DANA, ShopeePay, atau Mobile Banking. Status terverifikasi otomatis!
                </p>
              </>
            ) : (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3">
                QRIS toko belum dikonfigurasi. Silakan konfirmasi pembayaran langsung ke WhatsApp toko.
              </p>
            )}
          </div>
        )}

        {/* Buyer Details Form (while pending) */}
        {order.status === "pending" && (
          <form
            onSubmit={handleSaveBuyerInfo}
            className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-sm"
          >
            <h2 className="text-sm font-bold text-slate-900">Data & Catatan Pembeli</h2>
            <input
              type="text"
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder="Nama Anda"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
            />
            <input
              type="tel"
              value={buyerPhone}
              onChange={(e) => setBuyerPhone(e.target.value)}
              placeholder="Nomor WhatsApp (opsional)"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
            />
            <textarea
              value={buyerAddress}
              onChange={(e) => setBuyerAddress(e.target.value)}
              placeholder="Alamat pengantaran / nomor meja (opsional)"
              rows={2}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              value={buyerNote}
              onChange={(e) => setBuyerNote(e.target.value)}
              placeholder="Catatan pesanan (misal: es sedikit / tanpa sambal)"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={savingInfo}
              className="w-full py-2.5 rounded-xl text-white text-xs font-semibold disabled:opacity-60"
              style={{ backgroundColor: brand }}
            >
              {savingInfo ? "Menyimpan..." : infoSaved ? "Catatan Tersimpan" : "Simpan Data & Catatan"}
            </button>
          </form>
        )}

        <p className="text-center text-[11px] text-slate-400 pb-4">
          Didukung oleh NUSA Kasir · Cara Cerdas Kelola Usaha
        </p>
      </div>
    </div>
  );
}
