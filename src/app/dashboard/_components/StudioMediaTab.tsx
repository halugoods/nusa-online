"use client";

import { useState, useEffect, useCallback } from "react";
import { adminFetch } from "@/lib/api-client";
import StudioTemplatesManager from "./StudioTemplatesManager";

interface StudioPack {
  id: string;
  name: string;
  description: string;
  price_idr: number;
  credits?: number;
  photo_credits: number;
  video_credits: number;
  badge?: string;
  is_active: boolean;
}

interface StudioPricing {
  enabled: boolean;
  photo_credit_cost: number;
  video_credit_per_sec_short: number;
  video_credit_per_sec_extra: number;
  photo_unit_price_idr: number;
  video_8s_price_idr: number;
  video_15s_price_idr: number;
  video_8s_credits: number;
  video_15s_credits: number;
  packs: StudioPack[];
}

interface MediaJob {
  id: string;
  owner_uid: string;
  type: "photo" | "video";
  prompt: string;
  aspect_ratio: string;
  duration_sec?: number;
  status: "queued" | "processing" | "done" | "failed";
  stage: string;
  progress: number;
  media_url?: string;
  created_at: string;
}

export default function StudioMediaTab() {
  const [subTab, setSubTab] = useState<"templates" | "pricing" | "queue">("templates");
  const [pricing, setPricing] = useState<StudioPricing | null>(null);
  const [jobs, setJobs] = useState<MediaJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [grantUid, setGrantUid] = useState("");
  const [grantPhoto, setGrantPhoto] = useState(10);
  const [grantVideo, setGrantVideo] = useState(2);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, qRes] = await Promise.all([
        adminFetch<{ pricing: StudioPricing }>("/api/ai-media/pricing"),
        adminFetch<{ recent: MediaJob[] }>("/api/ai-media/poll_queue"),
      ]);
      setPricing(pRes.pricing);
      setJobs(qRes.recent || []);
    } catch (e: any) {
      setNotice({ type: "err", text: e.message ?? "Gagal memuat konfigurasi Studio Media" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function savePricing() {
    if (!pricing) return;
    setSaving(true);
    setNotice(null);
    try {
      await adminFetch("/api/ai-media/save_pricing", {
        method: "POST",
        body: JSON.stringify(pricing),
      });
      setNotice({ type: "ok", text: "Harga satuan & paket Studio Foto/Video berhasil disimpan ke R2!" });
    } catch (e: any) {
      setNotice({ type: "err", text: e.message ?? "Gagal menyimpan harga Studio" });
    } finally {
      setSaving(false);
    }
  }

  function addPack() {
    if (!pricing) return;
    setPricing({
      ...pricing,
      packs: [
        ...pricing.packs,
        {
          id: `pack_${Date.now()}`,
          name: "Paket Kredit Baru",
          description: "Kredit Studio Foto & Video AI",
          price_idr: 39000,
          credits: 1000,
          photo_credits: 1000,
          video_credits: 0,
          badge: "Baru",
          is_active: true,
        },
      ],
    });
  }

  function updatePack(idx: number, patch: Partial<StudioPack>) {
    if (!pricing) return;
    const next = pricing.packs.map((p, i) => (i === idx ? { ...p, ...patch } : p));
    setPricing({ ...pricing, packs: next });
  }

  function removePack(idx: number) {
    if (!pricing) return;
    setPricing({ ...pricing, packs: pricing.packs.filter((_, i) => i !== idx) });
  }

  async function handleGrantCredits() {
    if (!grantUid.trim()) return;
    try {
      await adminFetch("/api/ai-media/grant_credits", {
        method: "POST",
        body: JSON.stringify({
          owner_uid: grantUid.trim(),
          photo_credits: grantPhoto,
          video_credits: grantVideo,
        }),
      });
      setNotice({ type: "ok", text: `Berhasil kirim +${grantPhoto} Foto & +${grantVideo} Video ke ${grantUid}` });
      setGrantUid("");
    } catch (e: any) {
      setNotice({ type: "err", text: e.message ?? "Gagal kirim kredit" });
    }
  }

  async function handleUploadFulfill(jobId: string, file: File) {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const b64 = String(reader.result || "");
        await adminFetch("/api/ai-media/job_complete", {
          method: "POST",
          body: JSON.stringify({
            job_id: jobId,
            media_base64: b64,
            mime_type: file.type || "image/jpeg",
            engine_used: "nusa_studio",
          }),
        });
        setNotice({ type: "ok", text: `Hasil job ${jobId} berhasil diunggah & dikirim realtime ke chat HP user!` });
        await load();
      } catch (e: any) {
        setNotice({ type: "err", text: e.message ?? "Gagal menyelesaikan job" });
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleFailRefund(jobId: string) {
    try {
      await adminFetch("/api/ai-media/job_fail", {
        method: "POST",
        body: JSON.stringify({ job_id: jobId, error: "Dibatalkan admin — kredit dikembalikan 100%" }),
      });
      setNotice({ type: "ok", text: `Job ${jobId} dibatalkan & kredit QRIS user dikembalikan 100%.` });
      await load();
    } catch (e: any) {
      setNotice({ type: "err", text: e.message ?? "Gagal membatalkan job" });
    }
  }

  if (loading || !pricing) {
    return <p className="text-sm text-gray-500">Memuat pengaturan Studio Foto &amp; Video AI...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Studio Foto &amp; Video AI</h2>
          <p className="text-sm text-gray-500">
            Kelola kurasi <strong>Template Visual (Umum &amp; 8 Varian)</strong>, tarif kredit QRIS, dan antrean render Studio NUSA.
          </p>
        </div>
        <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setSubTab("templates")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              subTab === "templates" ? "bg-white text-slate-900 shadow-sm" : "text-gray-600 hover:text-gray-900"
            }`}
          >
            Template Studio
          </button>
          <button
            type="button"
            onClick={() => setSubTab("pricing")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              subTab === "pricing" ? "bg-white text-slate-900 shadow-sm" : "text-gray-600 hover:text-gray-900"
            }`}
          >
            Harga &amp; Kredit
          </button>
          <button
            type="button"
            onClick={() => setSubTab("queue")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              subTab === "queue" ? "bg-white text-slate-900 shadow-sm" : "text-gray-600 hover:text-gray-900"
            }`}
          >
            Antrean ({jobs.length})
          </button>
        </div>
      </div>

      {subTab === "templates" && <StudioTemplatesManager />}

      {subTab !== "templates" && notice && (
        <div
          className={`p-3 rounded-xl text-sm font-medium border ${
            notice.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Unit Pricing Card */}
      {subTab === "pricing" && (
      <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-gray-900">Harga Satuan &amp; Nilai Kredit</h3>
          <label className="flex items-center gap-2 text-xs font-semibold text-gray-700">
            <input
              type="checkbox"
              checked={pricing.enabled}
              onChange={(e) => setPricing({ ...pricing, enabled: e.target.checked })}
            />
            Aktifkan Studio Berbayar QRIS
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Tarif 1 Foto Studio (Kredit)</label>
            <input
              type="number"
              value={pricing.photo_credit_cost ?? 25}
              onChange={(e) => setPricing({ ...pricing, photo_credit_cost: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-gray-300"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Video 3–10d (Kredit / Detik)</label>
            <input
              type="number"
              value={pricing.video_credit_per_sec_short ?? 45}
              onChange={(e) => setPricing({ ...pricing, video_credit_per_sec_short: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-gray-300"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Video 11–15d (+Kredit / Detik &gt;10d)</label>
            <input
              type="number"
              value={pricing.video_credit_per_sec_extra ?? 90}
              onChange={(e) => setPricing({ ...pricing, video_credit_per_sec_extra: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-gray-300"
            />
          </div>
        </div>

        {/* Credit Packs CRUD */}
        <div className="pt-2 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Daftar Paket Kredit QRIS ({pricing.packs.length})
            </h4>
            <button
              type="button"
              onClick={addPack}
              className="px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-semibold"
            >
              + Tambah Paket
            </button>
          </div>
          <div className="space-y-3">
            {pricing.packs.map((pack, idx) => (
              <div key={pack.id} className="border border-gray-200 rounded-xl p-3 grid grid-cols-1 md:grid-cols-6 gap-2 items-end">
                <div className="md:col-span-2">
                  <label className="block text-[11px] text-gray-500 mb-0.5">Nama Paket</label>
                  <input
                    value={pack.name}
                    onChange={(e) => updatePack(idx, { name: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-gray-300"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-gray-500 mb-0.5">Harga (Rp)</label>
                  <input
                    type="number"
                    value={pack.price_idr}
                    onChange={(e) => updatePack(idx, { price_idr: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-gray-300"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-gray-500 mb-0.5">Jumlah Kredit</label>
                  <input
                    type="number"
                    value={pack.credits ?? pack.photo_credits}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      updatePack(idx, { credits: v, photo_credits: v });
                    }}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-gray-300"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-gray-500 mb-0.5">Badge</label>
                  <input
                    value={pack.badge ?? ""}
                    onChange={(e) => updatePack(idx, { badge: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-gray-300"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1 text-xs">
                    <input
                      type="checkbox"
                      checked={pack.is_active}
                      onChange={(e) => updatePack(idx, { is_active: e.target.checked })}
                    />
                    Aktif
                  </label>
                  <button
                    type="button"
                    onClick={() => removePack(idx)}
                    className="text-xs text-red-600 hover:underline"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={savePricing}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60"
        >
          {saving ? "Menyimpan..." : "Simpan Harga & Paket Studio"}
        </button>
      </div>

      {/* Manual Bonus Credit Grant */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-semibold text-gray-600 mb-1">Grant Kredit Bonus (Owner UID)</label>
          <input
            value={grantUid}
            onChange={(e) => setGrantUid(e.target.value)}
            placeholder="UID pemilik toko..."
            className="w-full px-3 py-2 text-sm rounded-xl border border-gray-300"
          />
        </div>
        <div className="w-28">
          <label className="block text-xs font-semibold text-gray-600 mb-1">+ Foto</label>
          <input
            type="number"
            value={grantPhoto}
            onChange={(e) => setGrantPhoto(Number(e.target.value))}
            className="w-full px-3 py-2 text-sm rounded-xl border border-gray-300"
          />
        </div>
        <div className="w-28">
          <label className="block text-xs font-semibold text-gray-600 mb-1">+ Video</label>
          <input
            type="number"
            value={grantVideo}
            onChange={(e) => setGrantVideo(Number(e.target.value))}
            className="w-full px-3 py-2 text-sm rounded-xl border border-gray-300"
          />
        </div>
        <button
          type="button"
          onClick={handleGrantCredits}
          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
        >
          Kirim Kredit
        </button>
      </div>
      </div>
      )}

      {/* Live Job Queue */}
      {subTab === "queue" && (
      <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-gray-900">Antrean Job Studio Foto &amp; Video ({jobs.length})</h3>
          <button
            type="button"
            onClick={load}
            className="px-3 py-1 rounded-lg border border-gray-300 text-xs font-semibold hover:bg-gray-50"
          >
            Refresh
          </button>
        </div>
        {jobs.length === 0 ? (
          <p className="text-xs text-gray-500">Belum ada permintaan render foto/video dari user.</p>
        ) : (
          <div className="divide-y divide-gray-100">
            {jobs.map((j) => (
              <div key={j.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">
                      {j.type.toUpperCase()} · {j.aspect_ratio}
                      {j.duration_sec ? ` · ${j.duration_sec}d` : ""}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        j.status === "done"
                          ? "bg-emerald-100 text-emerald-700"
                          : j.status === "failed"
                            ? "bg-red-100 text-red-700"
                            : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {j.status} ({j.progress}%)
                    </span>
                    <span className="text-[11px] font-mono text-gray-400">{j.id}</span>
                  </div>
                  <p className="text-xs text-gray-800 mt-1 line-clamp-2">{j.prompt}</p>
                  <p className="text-[11px] text-gray-400">Owner: {j.owner_uid} · {j.stage}</p>
                </div>

                {j.status !== "done" && j.status !== "failed" ? (
                  <div className="flex items-center gap-2">
                    <label className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer">
                      Upload Hasil
                      <input
                        type="file"
                        accept="image/*,video/mp4"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadFulfill(j.id, f);
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => handleFailRefund(j.id)}
                      className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 text-xs font-semibold"
                    >
                      Refund 100%
                    </button>
                  </div>
                ) : j.media_url ? (
                  <a
                    href={j.media_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-emerald-600 hover:underline"
                  >
                    Lihat Hasil
                  </a>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
      )}
    </div>
  );
}
