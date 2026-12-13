"use client";

import { useState, useEffect, useCallback, useRef } from "react";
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
import { fetchAiModels } from "@/lib/ai-settings";
import {
  decodeQrisFromImageFile,
  parseEmvQris,
  fetchShopeeStatus,
  requestShopeeOtp,
  verifyShopeeOtp,
  completeShopeeMerchantLogin,
  importShopeeSessionCookies,
  configureShopeeStore,
  type ShopeeStatusInfo,
} from "@/lib/qris-client";

const DEFAULT_AI_BILLING_STORE_KEY = "nusa_ai_billing";

const AI_PROVIDER_PRESETS = [
  { id: "openrouter", label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1" },
  { id: "groq", label: "Groq Cloud", baseUrl: "https://api.groq.com/openai/v1" },
  { id: "deepseek", label: "DeepSeek", baseUrl: "https://api.deepseek.com/v1" },
  { id: "openai", label: "OpenAI", baseUrl: "https://api.openai.com/v1" },
  { id: "custom", label: "Custom Base URL (Input Sendiri)", baseUrl: "" },
] as const;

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
    subheadline: "Analisis bisnis lebih cepat & cerdas untuk toko Anda",
    qris_static: "",
    qris_merchant_name: "NUSA Kasir",
    nusa_qris_store_key: DEFAULT_AI_BILLING_STORE_KEY,
    order_ttl_minutes: 15,
    provider_base_url: "",
    provider_api_key: "",
    provider_model: "",
    has_provider_key: false,
  });
  const [plans, setPlans] = useState<AiPlanAdmin[]>([]);
  const [orders, setOrders] = useState<AiPaymentOrderAdmin[]>([]);
  const [subs, setSubs] = useState<AiSubscriptionAdmin[]>([]);

  // Step 1: QRIS image decode state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [decodingQr, setDecodingQr] = useState(false);
  const [qrisPreviewUrl, setQrisPreviewUrl] = useState<string | null>(null);
  const [showManualQris, setShowManualQris] = useState(false);
  const [qrisMeta, setQrisMeta] = useState<{ merchant: string; city: string; valid: boolean } | null>(null);

  // Step 2: Shopee Partner session state
  const [shopeeStatus, setShopeeStatus] = useState<ShopeeStatusInfo | null>(null);
  const [checkingShopee, setCheckingShopee] = useState(false);
  const [shopeeAuthTab, setShopeeAuthTab] = useState<"otp" | "cookie">("otp");
  const [showReloginForm, setShowReloginForm] = useState(false);
  const [shopeePhone, setShopeePhone] = useState("");
  const [shopeePassword, setShopeePassword] = useState("");
  const [otpSentInfo, setOtpSentInfo] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [merchantChoices, setMerchantChoices] = useState<{ id: string; name: string }[]>([]);
  const [cookiePartner, setCookiePartner] = useState("");
  const [cookiePay, setCookiePay] = useState("");
  const [shopeeBusy, setShopeeBusy] = useState(false);

  // Step 3: Provider AI smart dropdown + Cek Koneksi → Model list
  const [providerPreset, setProviderPreset] = useState<string>("");
  const [checkingProvider, setCheckingProvider] = useState(false);
  const [detectedModels, setDetectedModels] = useState<string[]>([]);
  const [providerTestMsg, setProviderTestMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Form tambah paket baru & grant manual
  const [newPlan, setNewPlan] = useState({
    name: "",
    description: "",
    price_idr: "29000",
    duration_days: "30",
    badge: "Populer",
    model_override: "",
  });
  const [grantUid, setGrantUid] = useState("");
  const [grantEmail, setGrantEmail] = useState("");
  const [grantDays, setGrantDays] = useState("30");

  const effectiveStoreKey = (cfg.nusa_qris_store_key || DEFAULT_AI_BILLING_STORE_KEY).trim();

  const refreshShopeeStatus = useCallback(async (storeKey: string, probe = true) => {
    if (!storeKey) return;
    setCheckingShopee(true);
    try {
      const st = await fetchShopeeStatus(storeKey, probe);
      setShopeeStatus(st);
      if (st.sessionStatus === "connected") {
        setShowReloginForm(false);
      }
    } catch {
      setShopeeStatus({
        storeKey,
        sessionStatus: "unconfigured",
      });
    } finally {
      setCheckingShopee(false);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAiBillingAdmin();
      if (data.config) {
        const nextKey = data.config.nusa_qris_store_key?.trim() || DEFAULT_AI_BILLING_STORE_KEY;
        setCfg((prev) => ({
          ...prev,
          ...data.config!,
          nusa_qris_store_key: nextKey,
          provider_api_key: "",
        }));
        if (data.config.qris_static) {
          const parsed = parseEmvQris(data.config.qris_static);
          setQrisMeta({
            merchant: parsed.merchantName || data.config.qris_merchant_name || "",
            city: parsed.merchantCity,
            valid: parsed.crcValid,
          });
        }
        const savedBase = (data.config.provider_base_url || "").trim().replace(/\/+$/, "");
        const matchedPreset = AI_PROVIDER_PRESETS.find((p) => p.baseUrl && p.baseUrl === savedBase);
        setProviderPreset(matchedPreset ? matchedPreset.id : savedBase ? "custom" : "");
        refreshShopeeStatus(nextKey, false);
      }
      setPlans(data.plans ?? []);
      setOrders(data.orders ?? []);
      setSubs(data.subscriptions ?? []);
    } catch (e: any) {
      setNotice({ type: "err", text: e.message ?? "Gagal memuat data AI Berbayar" });
    } finally {
      setLoading(false);
    }
  }, [refreshShopeeStatus]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    return () => {
      if (qrisPreviewUrl) URL.revokeObjectURL(qrisPreviewUrl);
    };
  }, [qrisPreviewUrl]);

  // ─── Handler Step 1: Upload / Drop / Paste Foto QRIS ───────────────────
  async function handleQrisFile(file: File | null | undefined) {
    if (!file) return;
    setDecodingQr(true);
    setNotice(null);
    try {
      const decoded = await decodeQrisFromImageFile(file);
      if (qrisPreviewUrl) URL.revokeObjectURL(qrisPreviewUrl);
      setQrisPreviewUrl(URL.createObjectURL(file));
      setQrisMeta({
        merchant: decoded.merchantName,
        city: decoded.merchantCity,
        valid: decoded.crcValid,
      });
      setCfg((prev) => ({
        ...prev,
        qris_static: decoded.raw,
        qris_merchant_name: decoded.merchantName || prev.qris_merchant_name,
        nusa_qris_store_key: prev.nusa_qris_store_key?.trim() || DEFAULT_AI_BILLING_STORE_KEY,
      }));
      setNotice({
        type: "ok",
        text: `QRIS berhasil dibaca otomatis (${decoded.merchantName || "Merchant QRIS"}${decoded.crcValid ? " · Valid" : ""}). Lanjutkan hubungkan akun Shopee Partner di bawah.`,
      });
    } catch (err: any) {
      setNotice({ type: "err", text: err.message ?? "Gagal membaca gambar QRIS" });
    } finally {
      setDecodingQr(false);
    }
  }

  // ─── Handler Step 2: Shopee Partner Login & Outlet ─────────────────────
  async function handleRequestOtp() {
    if (!shopeePhone.trim()) {
      setNotice({ type: "err", text: "Masukkan nomor HP akun Shopee Partner." });
      return;
    }
    setShopeeBusy(true);
    setNotice(null);
    try {
      const res = await requestShopeeOtp(effectiveStoreKey, shopeePhone, shopeePassword);
      setOtpSentInfo(
        `Kode OTP dikirim ke ${res.phoneNumber} melalui ${res.channelName || "WhatsApp / SMS"}.`,
      );
      setMerchantChoices([]);
    } catch (err: any) {
      setNotice({
        type: "err",
        text: `Gagal kirim OTP: ${err.message}. Jika Shopee meminta verifikasi keamanan, gunakan tab "Impor Cookie Sesi".`,
      });
    } finally {
      setShopeeBusy(false);
    }
  }

  async function handleVerifyOtp() {
    if (!otpCode.trim()) return;
    setShopeeBusy(true);
    setNotice(null);
    try {
      const res = await verifyShopeeOtp(effectiveStoreKey, otpCode);
      if (res.status === "merchant-selection-required" && res.merchants?.length) {
        setMerchantChoices(res.merchants);
        setNotice({ type: "ok", text: "OTP valid. Pilih merchant Shopee Partner yang ingin dihubungkan." });
      } else {
        await finalizeShopeeConnection(res.merchantName || cfg.qris_merchant_name);
      }
    } catch (err: any) {
      setNotice({ type: "err", text: err.message ?? "Verifikasi OTP gagal" });
    } finally {
      setShopeeBusy(false);
    }
  }

  async function handlePickMerchant(merchantId: string) {
    setShopeeBusy(true);
    setNotice(null);
    try {
      const res = await completeShopeeMerchantLogin(effectiveStoreKey, merchantId);
      setMerchantChoices([]);
      await finalizeShopeeConnection(res.merchantName || cfg.qris_merchant_name);
    } catch (err: any) {
      setNotice({ type: "err", text: err.message ?? "Gagal memilih merchant" });
    } finally {
      setShopeeBusy(false);
    }
  }

  async function handleImportCookies() {
    if (!cookiePartner.trim()) {
      setNotice({ type: "err", text: "Tempel string cookie Shopee Partner terlebih dahulu." });
      return;
    }
    setShopeeBusy(true);
    setNotice(null);
    try {
      const res = await importShopeeSessionCookies(effectiveStoreKey, cookiePartner, cookiePay);
      setCookiePartner("");
      setCookiePay("");
      await finalizeShopeeConnection(res.merchantName || res.storeName || cfg.qris_merchant_name);
    } catch (err: any) {
      setNotice({ type: "err", text: err.message ?? "Gagal mengimpor sesi Shopee Partner" });
    } finally {
      setShopeeBusy(false);
    }
  }

  async function finalizeShopeeConnection(merchantName: string) {
    if (cfg.qris_static.trim()) {
      await configureShopeeStore(effectiveStoreKey, {
        staticQris: cfg.qris_static.trim(),
        storeName: merchantName,
      }).catch(() => {});
    }
    const nextCfg = {
      ...cfg,
      nusa_qris_store_key: effectiveStoreKey,
      qris_merchant_name: merchantName || cfg.qris_merchant_name,
    };
    setCfg(nextCfg);
    await saveAiBillingConfig(nextCfg).catch(() => {});
    setOtpSentInfo(null);
    setOtpCode("");
    setShowReloginForm(false);
    await refreshShopeeStatus(effectiveStoreKey, true);
    setNotice({
      type: "ok",
      text: `Akun Shopee Partner (${merchantName || effectiveStoreKey}) berhasil terhubung!`,
    });
  }

  async function handleSelectOutlet(selectedStoreId: string) {
    setShopeeBusy(true);
    try {
      await configureShopeeStore(effectiveStoreKey, { selectedStoreId });
      await refreshShopeeStatus(effectiveStoreKey, false);
      setNotice({ type: "ok", text: "Filter outlet cabang Shopee Partner diperbarui." });
    } catch (err: any) {
      setNotice({ type: "err", text: err.message ?? "Gagal mengganti outlet" });
    } finally {
      setShopeeBusy(false);
    }
  }

  // ─── Handler Step 3: Cek Koneksi Provider AI → Auto-Detect Model ───────
  async function handleCheckAiProvider() {
    if (!cfg.provider_base_url.trim()) {
      setProviderTestMsg({ ok: false, text: "Pilih provider atau isi Base URL terlebih dahulu." });
      return;
    }
    setCheckingProvider(true);
    setProviderTestMsg(null);
    try {
      const models = await fetchAiModels({
        baseUrl: cfg.provider_base_url.trim(),
        apiKey: (cfg.provider_api_key || "").trim(),
      });
      if (models.length > 0) {
        setDetectedModels(models);
        if (!cfg.provider_model || !models.includes(cfg.provider_model)) {
          setCfg((prev) => ({ ...prev, provider_model: models[0] }));
        }
        setProviderTestMsg({
          ok: true,
          text: `Koneksi berhasil — ${models.length} model AI terdeteksi.`,
        });
      } else {
        setProviderTestMsg({
          ok: false,
          text: "Tidak ada daftar model yang dikembalikan. Pastikan API Key benar.",
        });
      }
    } catch (err: any) {
      setProviderTestMsg({ ok: false, text: err.message ?? "Gagal menghubungi provider AI" });
    } finally {
      setCheckingProvider(false);
    }
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const payload: AiBillingConfigAdmin = {
        ...cfg,
        nusa_qris_store_key: effectiveStoreKey,
      };
      await saveAiBillingConfig(payload);
      if (payload.qris_static.trim() && shopeeStatus?.sessionStatus === "connected") {
        await configureShopeeStore(effectiveStoreKey, {
          staticQris: payload.qris_static.trim(),
          storeName: payload.qris_merchant_name,
        }).catch(() => {});
      }
      setNotice({
        type: "ok",
        text: payload.enabled
          ? "Pengaturan disimpan — opsi AI Berbayar kini AKTIF di aplikasi NUSA Pro."
          : "Pengaturan disimpan — opsi AI Berbayar NONAKTIF (aplikasi hanya menampilkan AI Lokal + BYOK).",
      });
      await load();
    } catch (err: any) {
      setNotice({ type: "err", text: err.message ?? "Gagal menyimpan pengaturan" });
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
      setNotice({ type: "ok", text: "Paket langganan AI berhasil ditambahkan." });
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
        Memuat konfigurasi Pembayaran QRIS &amp; AI Berbayar...
      </div>
    );
  }

  const hasValidQris = cfg.qris_static.trim().startsWith("000201");
  const isShopeeConnected = shopeeStatus?.sessionStatus === "connected" && !shopeeStatus.circuitOpen;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-gray-900">
            AI Berbayar &amp; Pembayaran QRIS Otomatis
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Atur gambar QRIS statis, sambungkan sesi Shopee Partner, dan kelola paket AI Cloud Pro. Kode unik otomatis terikat per pengguna agar tidak tercampur dengan transaksi dagang offline.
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
          className={`px-4 py-3 rounded-2xl text-xs font-medium border ${
            notice.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-800 border-red-200"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* ══════════════════ MASTER FORM (3 LANGKAH) ══════════════════ */}
      <form onSubmit={handleSaveConfig} className="space-y-5">
        {/* Toggle Aktif/Nonaktif */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-gray-900">
              Tampilkan Opsi AI Berbayar di Aplikasi NUSA Pro
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Saat nonaktif, pengguna hanya melihat AI Lokal &amp; BYOK tanpa tombol pembelian apa pun.
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none shrink-0">
            <input
              type="checkbox"
              checked={cfg.enabled}
              onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })}
              className="w-5 h-5 accent-emerald-600 rounded"
            />
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full ${
                cfg.enabled
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-gray-100 text-gray-600"
              }`}
            >
              {cfg.enabled ? "Aktif" : "Nonaktif"}
            </span>
          </label>
        </div>

        {/* LANGKAH 1 — UPLOAD FOTO QRIS STATIS */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Langkah 1
              </p>
              <h3 className="text-sm font-bold text-gray-900">
                Lampirkan Foto QRIS Statis Anda
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Unggah gambar/screenshot QRIS Merchant Anda — sistem otomatis mengekstrak string QRIS &amp; nama toko.
              </p>
            </div>
            {hasValidQris && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold shrink-0">
                QRIS Terpasang
              </span>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleQrisFile(e.target.files?.[0])}
          />

          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleQrisFile(e.dataTransfer.files?.[0]);
            }}
            onPaste={(e) => {
              const file = Array.from(e.clipboardData.files)[0];
              if (file) handleQrisFile(file);
            }}
            tabIndex={0}
            className={`border-2 border-dashed rounded-2xl p-5 text-center cursor-pointer transition-colors ${
              hasValidQris
                ? "border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50/70"
                : "border-gray-300 bg-gray-50/70 hover:border-emerald-400 hover:bg-emerald-50/30"
            }`}
          >
            {decodingQr ? (
              <p className="text-xs font-semibold text-emerald-700 py-3">
                Membaca kode QRIS dari gambar...
              </p>
            ) : (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                {qrisPreviewUrl && (
                  <img
                    src={qrisPreviewUrl}
                    alt="Preview QRIS"
                    className="w-20 h-20 object-contain rounded-xl border border-gray-200 bg-white p-1"
                  />
                )}
                <div className="text-left sm:text-left text-center">
                  <p className="text-sm font-bold text-gray-800">
                    {hasValidQris
                      ? "Klik atau seret gambar baru untuk mengganti QRIS"
                      : "Klik untuk Pilih Gambar QRIS (atau seret & tempel di sini)"}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    Mendukung PNG, JPG, WebP · String QRIS diekstrak langsung di browser Anda.
                  </p>
                  {qrisMeta && (
                    <p className="text-xs font-semibold text-emerald-700 mt-2">
                      Merchant terdeteksi: {qrisMeta.merchant || cfg.qris_merchant_name}
                      {qrisMeta.city ? ` (${qrisMeta.city})` : ""}
                      {qrisMeta.valid ? " · Format EMVCo valid" : ""}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Nama Merchant QRIS
              </label>
              <input
                value={cfg.qris_merchant_name}
                onChange={(e) => setCfg({ ...cfg, qris_merchant_name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Judul Penawaran di Aplikasi
              </label>
              <input
                value={cfg.headline}
                onChange={(e) => setCfg({ ...cfg, headline: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Masa Berlaku Order (Menit)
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
          </div>

          <div>
            <button
              type="button"
              onClick={() => setShowManualQris((v) => !v)}
              className="text-xs font-semibold text-gray-500 hover:text-gray-800 underline"
            >
              {showManualQris ? "Sembunyikan string QRIS mentah" : "Lihat / edit string QRIS manual"}
            </button>
            {showManualQris && (
              <textarea
                rows={2}
                value={cfg.qris_static}
                onChange={(e) => {
                  const val = e.target.value;
                  setCfg({ ...cfg, qris_static: val });
                  if (val.trim().startsWith("000201")) {
                    const p = parseEmvQris(val);
                    setQrisMeta({ merchant: p.merchantName, city: p.merchantCity, valid: p.crcValid });
                  }
                }}
                placeholder="00020101021126...5802ID...6304XXXX"
                className="mt-2 w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-mono"
              />
            )}
          </div>
        </div>

        {/* LANGKAH 2 — HUBUNGKAN SESI SHOPEE PARTNER */}
        <div
          className={`bg-white rounded-2xl border p-5 space-y-4 transition-opacity ${
            hasValidQris ? "border-gray-200" : "border-gray-200 opacity-70"
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Langkah 2
              </p>
              <h3 className="text-sm font-bold text-gray-900">
                Hubungkan Akun Shopee Partner (Verifikasi Pembayaran Otomatis)
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                {hasValidQris
                  ? "Masuk ke akun Shopee Partner pemilik QRIS di atas agar setiap pembayaran AI otomatis terbaca lunas."
                  : "Unggah foto QRIS pada Langkah 1 terlebih dahulu sebelum menyambungkan akun Shopee Partner."}
              </p>
            </div>
            <button
              type="button"
              disabled={checkingShopee}
              onClick={() => refreshShopeeStatus(effectiveStoreKey, true)}
              className="self-start sm:self-auto px-3 py-1.5 rounded-full border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              {checkingShopee ? "Mengecek..." : "Cek Status Sesi"}
            </button>
          </div>

          {/* Kartu status koneksi live */}
          {isShopeeConnected && !showReloginForm ? (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-emerald-800">
                    Shopee Partner Terhubung · {shopeeStatus?.storeName || cfg.qris_merchant_name}
                  </p>
                  <p className="text-[11px] text-emerald-700 mt-0.5">
                    ID Sesi: <code className="font-mono">{effectiveStoreKey}</code> · Siap mendeteksi pembayaran kode unik secara otomatis.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowReloginForm(true)}
                  className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-white border border-emerald-300 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  Login Ulang / Ganti Akun
                </button>
              </div>

              {shopeeStatus?.stores && shopeeStatus.stores.length > 0 && (
                <div className="pt-2 border-t border-emerald-200/70">
                  <label className="block text-xs font-semibold text-emerald-900 mb-1">
                    Pilih Outlet Cabang Pemantau Mutasi
                  </label>
                  <select
                    value={shopeeStatus.selectedStoreId || "ALL"}
                    disabled={shopeeBusy}
                    onChange={(e) => handleSelectOutlet(e.target.value)}
                    className="w-full sm:w-80 px-3 py-2 rounded-xl border border-emerald-300 bg-white text-xs font-semibold text-gray-800"
                  >
                    <option value="ALL">Semua Outlet Cabang ({shopeeStatus.stores.length})</option>
                    {shopeeStatus.stores.map((s) => (
                      <option key={s.storeId} value={s.storeId}>
                        {s.storeName} ({s.storeId})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-4">
              {shopeeStatus?.sessionStatus === "expired" && (
                <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-medium">
                  Sesi Shopee Partner sebelumnya sudah berakhir. Silakan login ulang di bawah ini.
                </div>
              )}

              {/* Switch metode login */}
              <div className="inline-flex p-1 rounded-xl bg-gray-200/70">
                <button
                  type="button"
                  onClick={() => setShopeeAuthTab("otp")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    shopeeAuthTab === "otp"
                      ? "bg-white text-gray-900 shadow-sm"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  Login Nomor HP (OTP)
                </button>
                <button
                  type="button"
                  onClick={() => setShopeeAuthTab("cookie")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    shopeeAuthTab === "cookie"
                      ? "bg-white text-gray-900 shadow-sm"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  Impor Cookie Sesi
                </button>
              </div>

              {shopeeAuthTab === "otp" ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Nomor HP Shopee Partner
                      </label>
                      <input
                        value={shopeePhone}
                        onChange={(e) => setShopeePhone(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        className="w-full px-3 py-2 border border-gray-200 bg-white rounded-xl text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Password Shopee Partner (Opsional)
                      </label>
                      <input
                        type="password"
                        value={shopeePassword}
                        onChange={(e) => setShopeePassword(e.target.value)}
                        placeholder="Kosongkan untuk login via OTP saja"
                        className="w-full px-3 py-2 border border-gray-200 bg-white rounded-xl text-sm"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={shopeeBusy || !hasValidQris}
                      onClick={handleRequestOtp}
                      className="px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-bold hover:bg-gray-800 disabled:opacity-50"
                    >
                      {shopeeBusy ? "Mengirim OTP..." : "Kirim Kode OTP"}
                    </button>
                    {showReloginForm && (
                      <button
                        type="button"
                        onClick={() => setShowReloginForm(false)}
                        className="px-3 py-2 rounded-xl text-xs font-semibold text-gray-500 hover:text-gray-800"
                      >
                        Batal
                      </button>
                    )}
                  </div>

                  {otpSentInfo && (
                    <div className="p-3.5 rounded-xl bg-white border border-emerald-200 space-y-2.5">
                      <p className="text-xs font-semibold text-emerald-700">{otpSentInfo}</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          placeholder="Masukkan 6 digit OTP"
                          className="w-48 px-3 py-2 border border-gray-200 rounded-xl text-sm font-mono tracking-widest"
                        />
                        <button
                          type="button"
                          disabled={shopeeBusy || !otpCode.trim()}
                          onClick={handleVerifyOtp}
                          className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {shopeeBusy ? "Memverifikasi..." : "Verifikasi & Hubungkan"}
                        </button>
                      </div>
                    </div>
                  )}

                  {merchantChoices.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-white border border-gray-200 space-y-2">
                      <p className="text-xs font-bold text-gray-800">
                        Pilih Akun Merchant Shopee Partner:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {merchantChoices.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            disabled={shopeeBusy}
                            onClick={() => handlePickMerchant(m.id)}
                            className="px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                          >
                            {m.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-gray-600 leading-relaxed">
                    Gunakan metode ini jika Shopee meminta verifikasi keamanan di browser: buka{" "}
                    <a
                      href="https://partner.shopee.co.id"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-700 font-semibold underline"
                    >
                      partner.shopee.co.id
                    </a>{" "}
                    → login sampai halaman Dashboard → salin nilai cookie (wajib mengandung{" "}
                    <code className="font-mono text-[11px]">__shopee_partner_website_x_token_live</code>) lalu tempel di bawah.
                  </p>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Cookie Shopee Partner
                    </label>
                    <textarea
                      rows={2}
                      value={cookiePartner}
                      onChange={(e) => setCookiePartner(e.target.value)}
                      placeholder="__shopee_partner_website_x_token_live=...; ..."
                      className="w-full px-3 py-2 border border-gray-200 bg-white rounded-xl text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Cookie ShopeePay (Opsional)
                    </label>
                    <input
                      value={cookiePay}
                      onChange={(e) => setCookiePay(e.target.value)}
                      placeholder="Opsional — sistem otomatis menukar token jika kosong"
                      className="w-full px-3 py-2 border border-gray-200 bg-white rounded-xl text-xs font-mono"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={shopeeBusy || !cookiePartner.trim()}
                    onClick={handleImportCookies}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {shopeeBusy ? "Menyimpan Sesi..." : "Hubungkan Sesi Shopee Partner"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* LANGKAH 3 — PROVIDER AI BERBAYAR (SMART DROPDOWN + CEK KONEKSI → MODEL) */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Langkah 3
            </p>
            <h3 className="text-sm font-bold text-gray-900">
              Provider &amp; Model AI untuk Pelanggan Berbayar
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Pilih layanan AI, masukkan API Key, lalu klik <strong>Cek Koneksi</strong> untuk memuat daftar model secara otomatis.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Pilih Provider AI
              </label>
              <select
                value={providerPreset}
                onChange={(e) => {
                  const id = e.target.value;
                  setProviderPreset(id);
                  setDetectedModels([]);
                  setProviderTestMsg(null);
                  const found = AI_PROVIDER_PRESETS.find((p) => p.id === id);
                  if (found && found.baseUrl) {
                    setCfg((prev) => ({ ...prev, provider_base_url: found.baseUrl }));
                  } else if (id === "custom") {
                    setCfg((prev) => ({ ...prev, provider_base_url: "" }));
                  }
                }}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white"
              >
                <option value="">-- Pilih Provider AI --</option>
                {AI_PROVIDER_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                API Key{" "}
                {cfg.has_provider_key && (
                  <span className="text-emerald-600 font-semibold">(Sudah tersimpan)</span>
                )}
              </label>
              <input
                type="password"
                value={cfg.provider_api_key ?? ""}
                onChange={(e) => setCfg({ ...cfg, provider_api_key: e.target.value })}
                placeholder={cfg.has_provider_key ? "Biarkan kosong jika tidak diganti" : "sk-..."}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-mono"
              />
            </div>
          </div>

          {(providerPreset === "custom" || (providerPreset === "" && cfg.provider_base_url)) && (
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Custom Base URL (OpenAI-Compatible)
              </label>
              <input
                value={cfg.provider_base_url}
                onChange={(e) => setCfg({ ...cfg, provider_base_url: e.target.value })}
                placeholder="https://api.example.com/v1"
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-mono"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={checkingProvider || !cfg.provider_base_url.trim()}
              onClick={handleCheckAiProvider}
              className="px-4 py-2 rounded-xl border border-gray-300 bg-white text-xs font-bold text-gray-800 hover:bg-gray-50 disabled:opacity-50"
            >
              {checkingProvider ? "Memeriksa Koneksi..." : "Cek Koneksi & Muat Model"}
            </button>
            {providerTestMsg && (
              <span
                className={`text-xs font-semibold ${
                  providerTestMsg.ok ? "text-emerald-700" : "text-red-600"
                }`}
              >
                {providerTestMsg.text}
              </span>
            )}
          </div>

          {(detectedModels.length > 0 || cfg.provider_model) && (
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Model AI Aktif
              </label>
              {detectedModels.length > 0 ? (
                <select
                  value={cfg.provider_model}
                  onChange={(e) => setCfg({ ...cfg, provider_model: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-mono bg-white"
                >
                  {detectedModels.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  value={cfg.provider_model}
                  onChange={(e) => setCfg({ ...cfg, provider_model: e.target.value })}
                  placeholder="Klik Cek Koneksi untuk memuat daftar model"
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-mono"
                />
              )}
            </div>
          )}

          <div className="flex justify-end pt-3 border-t border-gray-100">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:opacity-95 disabled:opacity-50"
            >
              {saving ? "Menyimpan..." : "Simpan Semua Pengaturan"}
            </button>
          </div>
        </div>
      </form>

      {/* ══════════════════ PAKET LANGGANAN AI ══════════════════ */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
        <h3 className="text-sm font-bold text-gray-900">
          Daftar Paket AI Berbayar ({plans.length})
        </h3>
        {plans.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {plans.map((p) => (
              <div
                key={p.id}
                className="p-4 rounded-xl border border-gray-200 flex items-start justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-gray-900">{p.name}</span>
                    {p.badge && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        {p.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-extrabold text-primary mt-1">
                    {formatRp(p.price_idr)}{" "}
                    <span className="text-xs font-normal text-gray-500">
                      / {p.duration_days} hari
                    </span>
                  </p>
                  {p.description && (
                    <p className="text-xs text-gray-500 mt-1">{p.description}</p>
                  )}
                </div>
                <button
                  onClick={() => handleDeletePlan(p.id)}
                  className="text-xs font-semibold text-red-600 hover:underline shrink-0"
                >
                  Hapus
                </button>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={handleAddPlan}
          className="grid grid-cols-1 md:grid-cols-5 gap-3 pt-3 border-t border-gray-100"
        >
          <input
            value={newPlan.name}
            onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })}
            placeholder="Nama paket (mis. Pro 30 Hari)"
            className="md:col-span-2 px-3 py-2 border border-gray-200 rounded-xl text-sm"
            required
          />
          <input
            type="number"
            value={newPlan.price_idr}
            onChange={(e) => setNewPlan({ ...newPlan, price_idr: e.target.value })}
            placeholder="Harga (Rp)"
            className="px-3 py-2 border border-gray-200 rounded-xl text-sm"
            required
          />
          <input
            type="number"
            value={newPlan.duration_days}
            onChange={(e) => setNewPlan({ ...newPlan, duration_days: e.target.value })}
            placeholder="Hari"
            className="px-3 py-2 border border-gray-200 rounded-xl text-sm"
            required
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-bold hover:bg-gray-800"
          >
            + Tambah Paket
          </button>
        </form>
      </div>

      {/* ══════════════════ AUDIT ORDER QRIS & LANGGANAN ══════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
          <h3 className="text-sm font-bold text-gray-900">
            Riwayat Order QRIS Terbaru ({orders.length})
          </h3>
          {orders.length === 0 ? (
            <p className="text-xs text-gray-400 py-4">Belum ada order pembayaran AI.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-gray-400 border-b border-gray-100">
                    <th className="py-2 pr-2">Pengguna</th>
                    <th className="py-2 pr-2">Total (Kode)</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {orders.slice(0, 15).map((o) => (
                    <tr key={o.id}>
                      <td className="py-2 pr-2 font-mono text-[11px] text-gray-700">
                        {o.owner_email || o.owner_uid.slice(0, 14)}
                      </td>
                      <td className="py-2 pr-2 font-semibold text-gray-900">
                        {formatRp(o.total_amount)}{" "}
                        <span className="text-emerald-600">(+{o.unique_code})</span>
                      </td>
                      <td className="py-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            o.status === "PAID"
                              ? "bg-emerald-100 text-emerald-800"
                              : o.status === "PENDING"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {o.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
          <h3 className="text-sm font-bold text-gray-900">
            Langganan AI Aktif &amp; Aktivasi Manual ({subs.length})
          </h3>
          <form onSubmit={handleManualGrant} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              value={grantUid}
              onChange={(e) => setGrantUid(e.target.value)}
              placeholder="Google UID pengguna"
              className="px-3 py-1.5 border border-gray-200 rounded-xl text-xs font-mono"
              required
            />
            <input
              value={grantEmail}
              onChange={(e) => setGrantEmail(e.target.value)}
              placeholder="Email (opsional)"
              className="px-3 py-1.5 border border-gray-200 rounded-xl text-xs"
            />
            <div className="flex gap-1.5">
              <input
                type="number"
                value={grantDays}
                onChange={(e) => setGrantDays(e.target.value)}
                className="w-16 px-2 py-1.5 border border-gray-200 rounded-xl text-xs"
              />
              <button
                type="submit"
                disabled={saving}
                className="flex-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
              >
                Aktifkan
              </button>
            </div>
          </form>

          {subs.length > 0 && (
            <div className="divide-y divide-gray-100 pt-2">
              {subs.slice(0, 10).map((s) => (
                <div
                  key={s.owner_uid}
                  className="py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-800 truncate">
                      {s.owner_email || s.owner_uid}
                    </p>
                    <p className="text-[11px] text-gray-500">
                      {s.plan_name} · s/d{" "}
                      {new Date(s.active_until).toLocaleDateString("id-ID")}
                    </p>
                  </div>
                  <button
                    onClick={async () => {
                      await grantAiSubscription({
                        action: "revoke",
                        owner_uid: s.owner_uid,
                      });
                      await load();
                    }}
                    className="text-[11px] font-semibold text-red-600 hover:underline shrink-0"
                  >
                    Cabut
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
