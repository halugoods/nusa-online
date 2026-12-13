"use client";

import { useState, useEffect, useCallback } from "react";
import { adminFetch } from "@/lib/api-client";

interface WaConfigData {
  url: string;
  has_auth_header: boolean;
  updated_at: string | null;
  healthy: boolean;
  latency_ms: number;
  proxy_url: string;
}

export default function WaGatewayTab() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [data, setData] = useState<WaConfigData | null>(null);
  const [url, setUrl] = useState("");
  const [authHeader, setAuthHeader] = useState("");
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<WaConfigData>("/api/wa-gateway/config");
      setData(res);
      setUrl(res.url || "");
      setAuthHeader("");
    } catch (e: any) {
      setNotice({ type: "err", text: e.message ?? "Gagal memuat status WA Gateway" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleTest() {
    if (!url.trim()) {
      setNotice({ type: "err", text: "Masukkan URL server WA Gateway terlebih dulu." });
      return;
    }
    setTesting(true);
    setNotice(null);
    try {
      const res = await adminFetch<{ ok: boolean; message: string }>("/api/wa-gateway/test", {
        method: "POST",
        body: JSON.stringify({ url: url.trim(), auth_header: authHeader.trim() }),
      });
      setNotice({ type: res.ok ? "ok" : "err", text: res.message });
    } catch (e: any) {
      setNotice({ type: "err", text: e.message ?? "Gagal menguji koneksi" });
    } finally {
      setTesting(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      await adminFetch("/api/wa-gateway/save_config", {
        method: "POST",
        body: JSON.stringify({ url: url.trim(), auth_header: authHeader.trim() }),
      });
      setNotice({
        type: "ok",
        text: "URL Server WA Gateway disimpan. Seluruh aplikasi NUSA Pro otomatis memakai server ini tanpa rebuild APK.",
      });
      await load();
    } catch (e: any) {
      setNotice({ type: "err", text: e.message ?? "Gagal menyimpan" });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="py-12 text-center text-sm text-gray-400">Memuat status Server WA 24/7...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-gray-900">Server WhatsApp Gateway 24/7</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Routing dinamis lewat proxy Cloudflare Worker (0 D1 read) — ganti server WA kapan saja tanpa perlu rebuild APK.
          </p>
        </div>
        <button
          onClick={load}
          className="self-start sm:self-auto px-3.5 py-1.5 rounded-full border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50"
        >
          Cek Ulang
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

      {/* Status Card */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                data?.healthy ? "bg-emerald-500" : "bg-amber-400"
              }`}
            />
            <span className="text-sm font-bold text-gray-900">
              {data?.healthy
                ? `Online (${data.latency_ms}ms)`
                : data?.url
                  ? "Server Tidak Merespons"
                  : "Belum Dikonfigurasi"}
            </span>
          </div>
          <p className="text-xs text-gray-500">
            Endpoint permanen di APK NUSA Pro:{" "}
            <code className="font-mono text-[11px] bg-gray-100 px-1.5 py-0.5 rounded">
              {data?.proxy_url || "https://nusa-cloud.halugoods-indonesia.workers.dev/wa-proxy"}
            </code>
          </p>
        </div>
        <div className="text-xs text-gray-500">
          Keep-Alive Cron: <strong className="text-emerald-700">Aktif tiap 10 menit</strong>
        </div>
      </div>

      {/* Form Config */}
      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            URL Server WA Gateway Target (Render Free / VPS Docker)
          </label>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://nusa-wa-gateway.onrender.com"
            className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm font-mono"
          />
          <p className="text-[11px] text-gray-500 mt-1">
            Container `ezpzpay` otomatis mencadangkan &amp; memulihkan sesi WA ke Cloudflare R2 sehingga restart tidak pernah meminta scan QR ulang.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Header Authorization Tambahan (Opsional){" "}
            {data?.has_auth_header && <span className="text-emerald-600">(Tersimpan)</span>}
          </label>
          <input
            type="password"
            value={authHeader}
            onChange={(e) => setAuthHeader(e.target.value)}
            placeholder="Kosongkan jika tidak diperlukan (mis. Bearer token)"
            className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm font-mono"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2">
          <button
            type="button"
            disabled={testing || !url.trim()}
            onClick={handleTest}
            className="px-4 py-2 rounded-xl border border-gray-300 bg-white text-xs font-bold text-gray-800 hover:bg-gray-50 disabled:opacity-50"
          >
            {testing ? "Menguji..." : "Test Koneksi"}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:opacity-95 disabled:opacity-50"
          >
            {saving ? "Menyimpan..." : "Simpan URL Server"}
          </button>
        </div>
      </form>
    </div>
  );
}
