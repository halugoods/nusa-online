"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { adminFetch } from "@/lib/api-client";

interface HtmlTemplate {
  id: string;
  name: string;
  category: "promo" | "event" | "brand" | "id_card" | "print_fisik" | "motion_reel";
  ratio: "1:1" | "9:16" | "4:3" | "3:4" | "16:9" | "cr80" | "a5" | "a4";
  width: number;
  height: number;
  slots: string[];
  html: string;
  updated_at?: string;
}

const SAMPLE_SLOTS: Record<string, string> = {
  "{{TITLE}}": "PROMO JUMAT BERKAH",
  "{{SUBTITLE}}": "Diskon Spesial Es Kopi Susu Gula Aren",
  "{{PRICE_OLD}}": "Rp 22.000",
  "{{PRICE_NEW}}": "Rp 15.000",
  "{{STORE_NAME}}": "Kedai Kopi Nusantara",
  "{{STORE_ADDRESS}}": "Jl. Sudirman No. 18, Jakarta",
  "{{STORE_SLOGAN}}": "Cara Cerdas Kelola Usaha",
  "{{BRAND_COLOR}}": "#10B981",
  "{{EMP_NAME}}": "Budi Santoso",
  "{{EMP_ROLE}}": "Kasir Senior",
  "{{EMP_ID}}": "EMP-001",
};

const DEFAULT_NEW_HTML = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
  body { width: 100vw; height: 100vh; background: linear-gradient(145deg, #0F172A, #1E293B); color: #fff; display: flex; flex-direction: column; justify-content: space-between; padding: 48px; }
  .badge { display: inline-block; background: {{BRAND_COLOR}}; color: #fff; font-weight: 800; padding: 10px 20px; border-radius: 999px; font-size: 20px; }
  h1 { font-size: 54px; line-height: 1.08; font-weight: 900; margin-top: 24px; }
  .sub { font-size: 24px; color: #CBD5E1; margin-top: 12px; }
  .price-box { background: rgba(255,255,255,0.08); border: 2px solid {{BRAND_COLOR}}; border-radius: 24px; padding: 24px 32px; display: flex; align-items: baseline; gap: 18px; }
  .old { text-decoration: line-through; color: #94A3B8; font-size: 24px; }
  .new { font-size: 48px; font-weight: 900; color: {{BRAND_COLOR}}; }
  .footer { display: flex; justify-content: space-between; align-items: center; font-size: 18px; color: #94A3B8; border-top: 1px solid rgba(255,255,255,0.12); padding-top: 20px; }
</style>
</head>
<body>
  <div>
    <span class="badge">{{STORE_NAME}}</span>
    <h1>{{TITLE}}</h1>
    <p class="sub">{{SUBTITLE}}</p>
  </div>
  <div class="price-box">
    <span class="old">{{PRICE_OLD}}</span>
    <span class="new">{{PRICE_NEW}}</span>
  </div>
  <div class="footer">
    <span>{{STORE_ADDRESS}}</span>
    <span>{{STORE_SLOGAN}}</span>
  </div>
</body>
</html>`;

export default function TemplatesTab() {
  const [items, setItems] = useState<HtmlTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [id, setId] = useState("promo_custom_1");
  const [name, setName] = useState("Promo Custom Baru");
  const [category, setCategory] = useState<HtmlTemplate["category"]>("promo");
  const [ratio, setRatio] = useState<HtmlTemplate["ratio"]>("1:1");
  const [html, setHtml] = useState(DEFAULT_NEW_HTML);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ templates: HtmlTemplate[] }>("/api/templates/registry?fresh=1");
      setItems(res.templates || []);
    } catch (e: any) {
      setNotice({ type: "err", text: e.message ?? "Gagal memuat registry template R2" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const previewDoc = useMemo(() => {
    let out = html;
    for (const [k, v] of Object.entries(SAMPLE_SLOTS)) {
      out = out.split(k).join(v);
    }
    return out;
  }, [html]);

  function selectTemplate(t: HtmlTemplate) {
    setId(t.id);
    setName(t.name);
    setCategory(t.category);
    setRatio(t.ratio);
    setHtml(t.html);
    setNotice(null);
  }

  async function handleSave() {
    setSaving(true);
    setNotice(null);
    const dims: Record<string, [number, number]> = {
      "1:1": [1080, 1080],
      "9:16": [1080, 1920],
      "4:3": [1200, 900],
      "3:4": [900, 1200],
      "16:9": [1920, 1080],
      cr80: [638, 1011],
      a5: [1240, 1748],
      a4: [1240, 1754],
    };
    const [width, height] = dims[ratio] || [1080, 1080];
    const detectedSlots = Array.from(new Set(html.match(/\{\{[A-Z0-9_]+\}\}/g) || []));

    try {
      await adminFetch("/api/templates/save", {
        method: "POST",
        body: JSON.stringify({ id, name, category, ratio, width, height, slots: detectedSlots, html }),
      });
      setNotice({ type: "ok", text: `Template "${name}" berhasil dipublikasikan ke R2 (0 D1 read)!` });
      await load();
    } catch (e: any) {
      setNotice({ type: "err", text: e.message ?? "Gagal menyimpan template" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(targetId: string) {
    try {
      await adminFetch("/api/templates/delete", {
        method: "POST",
        body: JSON.stringify({ id: targetId }),
      });
      setNotice({ type: "ok", text: `Template ${targetId} dihapus dari R2.` });
      await load();
    } catch (e: any) {
      setNotice({ type: "err", text: e.message ?? "Gagal menghapus template" });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Editor Template HTML Desain &amp; Kartu ID</h2>
          <p className="text-sm text-gray-500">
            Disimpan di Cloudflare R2 (`templates/registry.json`, 0 D1 read) — langsung sinkron ke Studio Desain, Kartu ID &amp; Asisten NUSA tanpa rebuild APK.
          </p>
        </div>
        <button
          onClick={load}
          className="px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-medium hover:bg-gray-50"
        >
          Muat Ulang R2
        </button>
      </div>

      {notice && (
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

      {/* Existing Cloud Templates */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-gray-800">
            Template Cloud R2 ({items.length}) — Tambahan di atas 21 Template Offline Bawaan APK
          </h3>
        </div>
        {loading ? (
          <p className="text-xs text-gray-400">Memuat daftar template...</p>
        ) : items.length === 0 ? (
          <p className="text-xs text-gray-500">
            Belum ada template kustom di R2. Buat template baru di bawah untuk mendistribusikan ke seluruh HP NUSA Kasir secara OTA.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {items.map((t) => (
              <div
                key={t.id}
                className="border border-gray-200 rounded-xl p-3 flex items-center justify-between gap-2 hover:border-emerald-400"
              >
                <button type="button" onClick={() => selectTemplate(t)} className="text-left flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{t.name}</p>
                  <p className="text-[11px] text-gray-500">
                    {t.category} · {t.ratio} · {t.slots?.length || 0} slot
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(t.id)}
                  className="text-xs text-red-600 hover:underline px-2 py-1"
                >
                  Hapus
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Split Editor + Live Iframe Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">ID Template</label>
              <input
                value={id}
                onChange={(e) => setId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-gray-300"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Nama Tampil</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-gray-300"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as HtmlTemplate["category"])}
                className="w-full px-3 py-2 text-sm rounded-xl border border-gray-300"
              >
                <option value="promo">Promo &amp; Diskon</option>
                <option value="event">Event &amp; Hari Raya</option>
                <option value="brand">Brand &amp; Menu</option>
                <option value="id_card">Kartu ID CR80</option>
                <option value="print_fisik">Cetak Fisik (Tent Card / Label)</option>
                <option value="motion_reel">HTML Motion Reel 9:16</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Rasio</label>
              <select
                value={ratio}
                onChange={(e) => setRatio(e.target.value as HtmlTemplate["ratio"])}
                className="w-full px-3 py-2 text-sm rounded-xl border border-gray-300"
              >
                <option value="1:1">1:1 (Feed 1080×1080)</option>
                <option value="9:16">9:16 (Story 1080×1920)</option>
                <option value="4:3">4:3 (Landscape)</option>
                <option value="3:4">3:4 (Portrait)</option>
                <option value="16:9">16:9 (Banner)</option>
                <option value="cr80">CR80 (Kartu ID)</option>
                <option value="a5">A5 (Tent Card QRIS)</option>
                <option value="a4">A4 (Label Harga)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Kode HTML (Gunakan slot `{"{{TITLE}}"}`, `{"{{PRICE_NEW}}"}`, `{"{{STORE_LOGO}}"}`, `{"{{BRAND_COLOR}}"}`, `{"{{PRODUCT_IMAGE}}"}`)
            </label>
            <textarea
              value={html}
              onChange={(e) => setHtml(e.target.value)}
              rows={16}
              className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-gray-300 bg-slate-950 text-emerald-300"
            />
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60"
          >
            {saving ? "Mempublikasikan ke R2..." : "Publikasikan Template ke R2"}
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-gray-800">Live Preview ({ratio})</h3>
            <span className="text-[11px] text-gray-400">Simulasi Brand Kit Toko</span>
          </div>
          <div className="flex-1 bg-slate-100 rounded-xl p-3 flex items-center justify-center min-h-[420px]">
            <iframe
              title="Template Preview"
              srcDoc={previewDoc}
              sandbox="allow-scripts"
              className="bg-white rounded-xl shadow border border-slate-200"
              style={{
                width: ratio === "9:16" || ratio === "cr80" ? 260 : 360,
                height: ratio === "9:16" || ratio === "cr80" ? 460 : 360,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
