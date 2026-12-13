"use client";

import { useState, useEffect, useCallback } from "react";
import {
  fetchAiBillingAdmin,
  saveAiBillingConfig,
  saveAiPlan,
  deleteAiPlan,
  grantAiSubscription,
  type AiBillingConfigAdmin,
  type AiPlanAdmin,
  type AiPaymentOrderAdmin,
  type AiSubscriptionAdmin,
} from "@/lib/ai-billing-admin";

function formatRp(n: number): string {
  return `Rp ${Math.round(n || 0).toLocaleString("id-ID")}`;
}

export default function AiBillingTab() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [cfg, setCfg] = useState<AiBillingConfigAdmin>({
    enabled: false,
    headline: "Upgrade AI Cloud Pro",
    subheadline: "Analisis lebih tajam & cepat untuk toko Anda",
    qris_static: "",
    qris_merchant_name: "NUSA Kasir",
    nusa_qris_store_key: "",
    order_ttl_minutes: 15,
    provider_base_url: "https://openrouter.ai/api/v1",
    provider_api_key: "",
    provider_model: "google/gemini-2.0-flash-lite-001",
    has_provider_key: false,
  });
  const [plans, setPlans] = useState<AiPlanAdmin[]>([]);
  const [orders, setOrders] = useState<AiPaymentOrderAdmin[]>([]);
  const [subs, setSubs] = useState<AiSubscriptionAdmin[]>([]);

  // Form tambah paket baru
  const [newPlan, setNewPlan] = useState({
    name: "",
    description: "",
    price_idr: "29000",
    duration_days: "30",
    badge: "Populer",
    model_override: "",
  });

  // Form grant manual
  const [grantUid, setGrantUid] = useState("");
  const [grantEmail, setGrantEmail] = useState("");
  const [grantDays, setGrantDays] = useState("30");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAiBillingAdmin();
      if (data.config) {
        setCfg((prev) => ({
          ...prev,
          ...data.config!,
          provider_api_key: "",
        }));
      }
      setPlans(data.plans ?? []);
      setOrders(data.orders ?? []);
      setSubs(data.subscriptions ?? []);
    } catch (e: any) {
      setNotice({ type: "err", text: e.message ?? "Gagal memuat data AI Billing" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      await saveAiBillingConfig(cfg);
      setNotice({
        type: "ok",
        text: cfg.enabled
          ? "Konfigurasi disimpan — opsi AI Berbayar AKTIF di aplikasi Pro."
          : "Konfigurasi disimpan — opsi AI Berbayar NONAKTIF (app hanya menampilkan Qwen Lokal + BYOK).",
      });
      await load();
    } catch (err: any) {
      setNotice({ type: "err", text: err.message ?? "Gagal menyimpan" });
    } finally {
      setSaving(false);
    }
  }

  async function handleAddPlan(e: React.FormEvent) {
    e.preventDefault();
    if (!newPlan.name.trim()) return;
    setSaving(true);
    setNotice(null);
    try {
      await saveAiPlan({
        name: newPlan.name.trim(),
        description: newPlan.description.trim(),
        price_idr: Number(newPlan.price_idr) || 29000,
        duration_days: Number(newPlan.duration_days) || 30,
        badge: newPlan.badge.trim(),
        model_override: newPlan.model_override.trim(),
        is_active: 1,
        sort_order: plans.length,
      });
      setNewPlan({
        name: "",
        description: "",
        price_idr: "29000",
        duration_days: "30",
        badge: "",
        model_override: "",
      });
      setNotice({ type: "ok", text: "Paket AI berhasil ditambahkan." });
      await load();
    } catch (err: any) {
      setNotice({ type: "err", text: err.message ?? "Gagal menambah paket" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePlan(id: string) {
    try {
      await deleteAiPlan(id);
      await load();
    } catch (err: any) {
      setNotice({ type: "err", text: err.message ?? "Gagal menghapus paket" });
    }
  }

  async function handleManualGrant(e: React.FormEvent) {
    e.preventDefault();
    if (!grantUid.trim()) return;
    setSaving(true);
    try {
      await grantAiSubscription({
        action: "grant",
        owner_uid: grantUid.trim(),
        owner_email: grantEmail.trim(),
        duration_days: Number(grantDays) || 30,
        plan_name: "AI Cloud Pro (Manual)",
      });
      setGrantUid("");
      setGrantEmail("");
      setNotice({ type: "ok", text: "Langganan AI berhasil diaktifkan." });
      await load();
    } catch (err: any) {
      setNotice({ type: "err", text: err.message ?? "Gagal mengaktifkan" });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-gray-400">
        Memuat konfigurasi AI Berbayar & QRIS...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-gray-900">
            AI Berbayar &amp; QRIS Otomatis
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Kontrol penuh placeholder AI berbayar di aplikasi NUSA Pro dengan 5-Layer Anti-Collision QRIS (aman dipakai bareng dagang offline).
          </p>
        </div>
        <button
          onClick={load}
          className="self-start sm:self-auto px-3.5 py-1.5 rounded-full border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50"
        >
          Muat Ulang
        </button>
      </div>

      {notice && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-medium border ${
            notice.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-800 border-red-200"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* 1. Konfigurasi Master & QRIS Anti-Collision */}
      <form
        onSubmit={handleSaveConfig}
        className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-gray-100">
          <div>
            <h3 className="text-sm font-bold text-gray-900">
              Status Placeholder di Aplikasi User
            </h3>
            <p className="text-xs text-gray-500">
              Saat NONAKTIF, user Pro &amp; Lite hanya melihat Qwen 0.5B Lokal (+ BYOK Pro) tanpa tombol beli apapun.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={cfg.enabled}
              onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })}
              className="w-5 h-5 accent-primary rounded"
            />
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                cfg.enabled
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-gray-100 text-gray-600"
              }`}
            >
              {cfg.enabled ? "AKTIF" : "NONAKTIF"}
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Judul Penawaran di App
            </label>
            <input
              value={cfg.headline}
              onChange={(e) => setCfg({ ...cfg, headline: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Nama Merchant QRIS
            </label>
            <input
              value={cfg.qris_merchant_name}
              onChange={(e) =>
                setCfg({ ...cfg, qris_merchant_name: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            String QRIS Statis (EMVCo)
          </label>
          <textarea
            rows={2}
            value={cfg.qris_static}
            onChange={(e) => setCfg({ ...cfg, qris_static: e.target.value })}
            placeholder="00020101021126...5802ID...6304XXXX"
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-mono"
          />
          <p className="text-[11px] text-gray-500 mt-1">
            Setiap order otomatis menyuntikkan Tag 54 + kode unik 3 digit non-bulat (101–999, tanpa akhiran 0/50) yang terikat `user_id` dengan masa berlaku {cfg.order_ttl_minutes} menit agar tidak pernah bentrok dengan dagang offline.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Store Key `nusa-qris` (Auto-Verifikasi Shopee Partner)
            </label>
            <input
              value={cfg.nusa_qris_store_key}
              onChange={(e) =>
                setCfg({ ...cfg, nusa_qris_store_key: e.target.value })
              }
              placeholder="nk_..."
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Batas Waktu Order (Menit)
            </label>
            <input
              type="number"
              min={5}
              max={60}
              value={cfg.order_ttl_minutes}
              onChange={(e) =>
                setCfg({ ...cfg, order_ttl_minutes: Number(e.target.value) || 15 })
              }
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Model AI Berbayar Default
            </label>
            <input
              value={cfg.provider_model}
              onChange={(e) =>
                setCfg({ ...cfg, provider_model: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Provider Base URL (OpenRouter / Groq / OpenAI)
            </label>
            <input
              value={cfg.provider_base_url}
              onChange={(e) =>
                setCfg({ ...cfg, provider_base_url: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Provider API Key{" "}
              {cfg.has_provider_key && (
                <span className="text-emerald-600">(Tersimpan)</span>
              )}
            </label>
            <input
              type="password"
              value={cfg.provider_api_key ?? ""}
              onChange={(e) =>
                setCfg({ ...cfg, provider_api_key: e.target.value })
              }
              placeholder={
                cfg.has_provider_key
                  ? "Biarkan kosong untuk mempertahankan key lama"
                  : "sk-or-v1-..."
              }
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-mono"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-full bg-primary text-white text-xs font-bold hover:opacity-90 disabled:opacity-50"
          >
            {saving ? "Menyimpan..." : "Simpan Konfigurasi"}
          </button>
        </div>
      </form>

      {/* 2. Daftar Paket AI Berbayar */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
        <h3 className="text-sm font-bold text-gray-900">
          Daftar Paket AI Berbayar ({plans.length})
        </h3>
        {plans.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {plans.map((p) => (
              <div
                key={p.id}
                className="p-3.5 rounded-xl border border-gray-200 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-gray-900">
                      {p.name}
                    </span>
                    {p.badge && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        {p.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {p.description || "Akses penuh Asisten AI Cloud Pro"}
                  </p>
                  <p className="text-xs font-bold text-primary mt-1">
                    {formatRp(p.price_idr)} / {p.duration_days} hari
                  </p>
                </div>
                <button
                  onClick={() => handleDeletePlan(p.id)}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100"
                >
                  Hapus
                </button>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={handleAddPlan}
          className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 pt-3 border-t border-gray-100"
        >
          <input
            value={newPlan.name}
            onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })}
            placeholder="Nama Paket (cth: AI Pro 30 Hari)"
            className="px-3 py-2 border border-gray-200 rounded-xl text-xs md:col-span-2"
            required
          />
          <input
            type="number"
            value={newPlan.price_idr}
            onChange={(e) =>
              setNewPlan({ ...newPlan, price_idr: e.target.value })
            }
            placeholder="Harga (Rp)"
            className="px-3 py-2 border border-gray-200 rounded-xl text-xs"
            required
          />
          <input
            type="number"
            value={newPlan.duration_days}
            onChange={(e) =>
              setNewPlan({ ...newPlan, duration_days: e.target.value })
            }
            placeholder="Durasi (hari)"
            className="px-3 py-2 border border-gray-200 rounded-xl text-xs"
            required
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-full bg-gray-900 text-white text-xs font-bold hover:bg-gray-800"
          >
            + Tambah Paket
          </button>
        </form>
      </div>

      {/* 3. Log Order QRIS Otomatis & Aktivasi Manual */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h3 className="text-sm font-bold text-gray-900">
            Riwayat Pembayaran QRIS AI ({orders.length})
          </h3>
          <form onSubmit={handleManualGrant} className="flex flex-wrap gap-2">
            <input
              value={grantUid}
              onChange={(e) => setGrantUid(e.target.value)}
              placeholder="UID User"
              className="px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs w-36"
            />
            <input
              value={grantEmail}
              onChange={(e) => setGrantEmail(e.target.value)}
              placeholder="Email (opsional)"
              className="px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs w-40"
            />
            <input
              type="number"
              value={grantDays}
              onChange={(e) => setGrantDays(e.target.value)}
              className="px-2 py-1.5 border border-gray-200 rounded-lg text-xs w-16"
            />
            <button
              type="submit"
              disabled={saving || !grantUid.trim()}
              className="px-3 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-bold disabled:opacity-50"
            >
              Aktivasi Manual
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="py-2 px-3">Order</th>
                <th className="py-2 px-3">User</th>
                <th className="py-2 px-3">Paket</th>
                <th className="py-2 px-3">Nominal Unik</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-gray-400">
                    Belum ada transaksi pembayaran AI.
                  </td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-2 px-3 font-mono">{o.order_code}</td>
                    <td className="py-2 px-3">
                      <div className="font-semibold text-gray-900">
                        {o.owner_email || o.owner_uid.slice(0, 12)}
                      </div>
                      <div className="text-[10px] text-gray-400 font-mono">
                        {o.shopee_tx_id || o.owner_uid.slice(0, 16)}
                      </div>
                    </td>
                    <td className="py-2 px-3">{o.plan_name}</td>
                    <td className="py-2 px-3 font-bold">
                      {formatRp(o.total_amount)}
                      <span className="text-[10px] font-normal text-gray-400 ml-1">
                        (+{o.unique_code})
                      </span>
                    </td>
                    <td className="py-2 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          o.status === "PAID"
                            ? "bg-emerald-100 text-emerald-800"
                            : o.status === "PENDING"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="py-2 px-3">
                      {o.status === "PENDING" && (
                        <button
                          onClick={async () => {
                            await grantAiSubscription({
                              action: "mark_paid",
                              order_id: o.id,
                            });
                            await load();
                          }}
                          className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold hover:bg-emerald-100"
                        >
                          Tandai Lunas
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Daftar Langganan Aktif */}
        {subs.length > 0 && (
          <div className="pt-4 border-t border-gray-100">
            <h4 className="text-xs font-bold text-gray-700 mb-2">
              Langganan AI Aktif ({subs.filter((s) => s.status === "ACTIVE").length})
            </h4>
            <div className="space-y-1.5">
              {subs.map((s) => (
                <div
                  key={s.owner_uid}
                  className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-gray-50"
                >
                  <div>
                    <span className="font-semibold text-gray-900">
                      {s.owner_email || s.owner_uid}
                    </span>
                    <span className="text-gray-500 ml-2">
                      {s.plan_name} • s/d{" "}
                      {new Date(s.active_until).toLocaleDateString("id-ID")}
                    </span>
                  </div>
                  {s.status === "ACTIVE" && (
                    <button
                      onClick={async () => {
                        await grantAiSubscription({
                          action: "revoke",
                          owner_uid: s.owner_uid,
                        });
                        await load();
                      }}
                      className="text-red-600 font-semibold hover:underline"
                    >
                      Cabut
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
