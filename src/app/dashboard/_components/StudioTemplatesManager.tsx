"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { adminFetch } from "@/lib/api-client";

export interface StudioTemplateItem {
  id: string;
  type: "photo" | "video";
  scope: "umum" | "varian";
  variant: string;
  title: string;
  category: string;
  preview_url: string;
  source_url?: string;
  status: "pending_review" | "approved" | "rejected";
  base_prompt?: string;
  grill_schema?: Array<Record<string, unknown>>;
  recommended_ratio?: string;
  recommended_duration?: number;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

const VARIANT_TABS = [
  { key: "all", label: "Semua" },
  { key: "umum", label: "Umum" },
  { key: "fnb", label: "F&B" },
  { key: "kelontong", label: "Kelontong" },
  { key: "laundry", label: "Laundry" },
  { key: "bengkel", label: "Bengkel" },
  { key: "salon", label: "Salon" },
  { key: "apotek", label: "Apotek" },
  { key: "fotocopy", label: "Fotocopy" },
  { key: "servis", label: "Servis" },
] as const;

const IMAGE_RATIOS = ["1:1", "4:5", "3:4", "2:3", "9:16", "5:4", "4:3", "3:2", "16:9", "21:9"];
const VIDEO_RATIOS = ["9:16", "16:9"];

export default function StudioTemplatesManager() {
  const [templates, setTemplates] = useState<StudioTemplateItem[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Filters
  const [activeTab, setActiveTab] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all"); // all | pending_review | approved | rejected
  const [typeFilter, setTypeFilter] = useState<string>("all"); // all | photo | video
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Lightbox & Edit/Create Modal
  const [lightboxItem, setLightboxItem] = useState<StudioTemplateItem | null>(null);
  const [editing, setEditing] = useState<Partial<StudioTemplateItem> & { preview_base64?: string; mime_type?: string } | null>(null);
  const [savingForm, setSavingForm] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ templates: StudioTemplateItem[]; counts: Record<string, number> }>(
        "/api/ai-media/templates?include_pending=1"
      );
      setTemplates(res.templates || []);
      setCounts(res.counts || {});
    } catch (e: any) {
      setNotice({ type: "err", text: e.message ?? "Gagal memuat daftar template studio" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((t) => {
      if (activeTab === "umum" && t.scope !== "umum") return false;
      if (activeTab !== "all" && activeTab !== "umum") {
        if (t.scope !== "varian" || t.variant !== activeTab) return false;
      }
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (typeFilter !== "all" && t.type !== typeFilter) return false;
      if (q) {
        const hay = `${t.title} ${t.category} ${t.variant} ${t.base_prompt ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [templates, activeTab, statusFilter, typeFilter, search]);

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAllVisible() {
    if (selectedIds.size === filtered.length && filtered.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((t) => t.id)));
    }
  }

  async function runBulkAction(action: "approve" | "reject" | "pending" | "delete" | "move_variant", ids: string[], extra?: Record<string, unknown>) {
    if (!ids.length) return;
    if (action === "delete" && !confirm(`Hapus permanen ${ids.length} template terpilih beserta gambarnya di R2?`)) {
      return;
    }
    setBusyId(ids.length === 1 ? ids[0] : "bulk");
    setNotice(null);
    try {
      if (action === "delete") {
        await Promise.all(
          ids.map((id) =>
            adminFetch("/api/ai-media/delete_template", {
              method: "POST",
              body: JSON.stringify({ id }),
            })
          )
        );
      } else {
        const patch: Record<string, unknown> =
          action === "approve"
            ? { status: "approved", is_active: true }
            : action === "reject"
              ? { status: "rejected", is_active: false }
              : action === "pending"
                ? { status: "pending_review", is_active: true }
                : { ...(extra || {}) };
        await Promise.all(
          ids.map((id) =>
            adminFetch("/api/ai-media/save_template", {
              method: "POST",
              body: JSON.stringify({ id, ...patch }),
            })
          )
        );
      }
      setSelectedIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });
      if (action === "delete") {
        setTemplates((prev) => prev.filter((t) => !ids.includes(t.id)));
      }
      await load();
      setNotice({
        type: "ok",
        text:
          action === "approve"
            ? `${ids.length} template ditandai DIPAKAI ✓`
            : action === "delete"
              ? `${ids.length} template dihapus permanen.`
              : action === "move_variant"
                ? `${ids.length} template berhasil dipindahkan.`
                : `${ids.length} template diperbarui.`,
      });
    } catch (e: any) {
      setNotice({ type: "err", text: e.message ?? "Gagal memproses aksi template" });
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveTemplate() {
    if (!editing) return;
    if (!editing.preview_url && !editing.preview_base64) {
      setNotice({ type: "err", text: "Upload gambar preview atau isi URL gambar terlebih dahulu." });
      return;
    }
    setSavingForm(true);
    setNotice(null);
    try {
      await adminFetch("/api/ai-media/save_template", {
        method: "POST",
        body: JSON.stringify(editing),
      });
      setEditing(null);
      await load();
      setNotice({ type: "ok", text: "Template Studio berhasil disimpan ke R2!" });
    } catch (e: any) {
      setNotice({ type: "err", text: e.message ?? "Gagal menyimpan template" });
    } finally {
      setSavingForm(false);
    }
  }

  function onPickPreviewFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      setEditing((prev) =>
        prev
          ? {
              ...prev,
              preview_base64: dataUrl,
              mime_type: file.type || "image/jpeg",
              title: prev.title || file.name.replace(/\.[^.]+$/, ""),
            }
          : prev
      );
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="space-y-5">
      {/* Header & Quick Add */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-gray-900">
            Kurasi &amp; CMS Template Studio ({counts.total ?? templates.length} Desain)
          </h3>
          <p className="text-xs text-gray-500">
            Saring desain referensi per tab <strong>Umum</strong> &amp; <strong>8 Varian</strong>. Klik{" "}
            <strong className="text-emerald-700">✓ Pakai</strong> pada desain favorit atau{" "}
            <strong className="text-red-600">Hapus</strong> yang kurang cocok. Setelah selesai filter, kabari Antigravity untuk mulai analisa Base Prompt &amp; Grill-Me!
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={load}
            className="px-3 py-2 rounded-xl border border-gray-300 text-xs font-semibold hover:bg-gray-50"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={() =>
              setEditing({
                type: "photo",
                scope: activeTab === "all" || activeTab === "umum" ? "umum" : "varian",
                variant: activeTab === "all" || activeTab === "umum" ? "all" : activeTab,
                title: "",
                category: "Promo",
                status: "approved",
                recommended_ratio: "9:16",
                is_active: true,
              })
            }
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            + Upload Template Baru
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold border ${
            notice.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-white rounded-xl border border-gray-200 p-3">
          <div className="text-[11px] font-semibold text-gray-500">Total Referensi</div>
          <div className="text-xl font-extrabold text-gray-900">{counts.total ?? templates.length}</div>
        </div>
        <div className="bg-amber-50/70 rounded-xl border border-amber-200 p-3">
          <div className="text-[11px] font-semibold text-amber-700">Menunggu Filter</div>
          <div className="text-xl font-extrabold text-amber-800">{counts.pending_review ?? 0}</div>
        </div>
        <div className="bg-emerald-50/70 rounded-xl border border-emerald-200 p-3">
          <div className="text-[11px] font-semibold text-emerald-700">Dipakai ✓</div>
          <div className="text-xl font-extrabold text-emerald-800">{counts.approved ?? 0}</div>
        </div>
        <div className="bg-slate-50 rounded-xl border border-slate-200 p-3">
          <div className="text-[11px] font-semibold text-slate-600">Sudah Ada Base Prompt</div>
          <div className="text-xl font-extrabold text-slate-800">
            {templates.filter((t) => Boolean(t.base_prompt && t.base_prompt.trim().length > 20)).length}
          </div>
        </div>
      </div>

      {/* Scope & 8 Variant Tabs */}
      <div className="flex flex-wrap gap-1.5 pb-1">
        {VARIANT_TABS.map((tab) => {
          const cnt =
            tab.key === "all"
              ? counts.total ?? templates.length
              : counts[tab.key] ?? 0;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab(tab.key);
                setSelectedIds(new Set());
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                active
                  ? "bg-slate-900 text-white shadow-sm"
                  : "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
              }`}
            >
              {tab.label} <span className={active ? "text-emerald-300" : "text-gray-400"}>({cnt})</span>
            </button>
          );
        })}
      </div>

      {/* Search + Status + Bulk Toolbar */}
      <div className="bg-white rounded-2xl border border-gray-200 p-3 flex flex-wrap items-center gap-2.5">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari judul / kategori..."
          className="flex-1 min-w-[180px] px-3 py-1.5 text-xs rounded-xl border border-gray-200"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 text-xs rounded-xl border border-gray-200 bg-white font-semibold"
        >
          <option value="all">Semua Status</option>
          <option value="pending_review">Menunggu Filter</option>
          <option value="approved">Dipakai ✓</option>
          <option value="rejected">Disembunyikan</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-1.5 text-xs rounded-xl border border-gray-200 bg-white font-semibold"
        >
          <option value="all">Foto &amp; Video</option>
          <option value="photo">Foto Saja</option>
          <option value="video">Video Saja</option>
        </select>
        <button
          type="button"
          onClick={selectAllVisible}
          className="px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-semibold hover:bg-gray-50"
        >
          {selectedIds.size === filtered.length && filtered.length > 0 ? "Batal Pilih" : `Pilih Semua (${filtered.length})`}
        </button>
        {selectedIds.size > 0 && (
          <>
            <button
              type="button"
              disabled={busyId === "bulk"}
              onClick={() => runBulkAction("approve", Array.from(selectedIds))}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
            >
              ✓ Pakai ({selectedIds.size})
            </button>
            <button
              type="button"
              disabled={busyId === "bulk"}
              onClick={() => runBulkAction("delete", Array.from(selectedIds))}
              className="px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold"
            >
              🗑 Hapus ({selectedIds.size})
            </button>
          </>
        )}
      </div>

      {/* Visual Gallery Grid */}
      {loading ? (
        <p className="text-sm text-gray-500 py-8 text-center">Memuat galeri template...</p>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500">
          Belum ada template di filter ini.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5">
          {filtered.map((item) => {
            const isSelected = selectedIds.has(item.id);
            const hasPrompt = Boolean(item.base_prompt && item.base_prompt.trim().length > 20);
            return (
              <div
                key={item.id}
                className={`group bg-white rounded-2xl border overflow-hidden flex flex-col transition ${
                  isSelected
                    ? "border-emerald-500 ring-2 ring-emerald-200"
                    : item.status === "approved"
                      ? "border-emerald-300"
                      : "border-gray-200"
                }`}
              >
                {/* Full-bleed Visual Preview */}
                <div className="relative aspect-[3/4] bg-slate-100 overflow-hidden">
                  <img
                    src={item.preview_url}
                    alt={item.title}
                    loading="lazy"
                    onClick={() => setLightboxItem(item)}
                    className="w-full h-full object-cover cursor-zoom-in group-hover:scale-[1.03] transition-transform duration-200"
                  />
                  {/* Select Checkbox */}
                  <button
                    type="button"
                    onClick={() => toggleSelect(item.id)}
                    className={`absolute top-2 left-2 w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold border shadow-sm ${
                      isSelected
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : "bg-white/90 border-gray-300 text-gray-500"
                    }`}
                  >
                    {isSelected ? "✓" : ""}
                  </button>
                  {/* Status Badge */}
                  <span
                    className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-extrabold shadow-sm ${
                      item.status === "approved"
                        ? "bg-emerald-600 text-white"
                        : item.status === "rejected"
                          ? "bg-red-600 text-white"
                          : "bg-amber-400 text-slate-900"
                    }`}
                  >
                    {item.status === "approved" ? "DIPAKAI ✓" : item.status === "rejected" ? "DITOLAK" : "REVIEW"}
                  </span>
                  {/* Scope + Prompt Ready Badge */}
                  <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-1 pointer-events-none">
                    <span className="px-2 py-0.5 rounded-md bg-black/65 text-white text-[10px] font-bold backdrop-blur-sm">
                      {item.scope === "umum" ? "UMUM" : item.variant.toUpperCase()} · {item.type.toUpperCase()}
                    </span>
                    {hasPrompt && (
                      <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/90 text-white text-[9px] font-bold">
                        AI PROMPT ✓
                      </span>
                    )}
                  </div>
                </div>

                {/* Metadata + 1-Tap Curation Controls */}
                <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-gray-900 line-clamp-1" title={item.title}>
                      {item.title}
                    </p>
                    <p className="text-[10.5px] text-gray-400 line-clamp-1">{item.category}</p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() =>
                          runBulkAction(item.status === "approved" ? "pending" : "approve", [item.id])
                        }
                        className={`py-1.5 rounded-lg text-[11px] font-bold transition ${
                          item.status === "approved"
                            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                            : "bg-emerald-600 text-white hover:bg-emerald-700"
                        }`}
                      >
                        {item.status === "approved" ? "✓ Dipakai" : "✓ Pakai"}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => runBulkAction("delete", [item.id])}
                        className="py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 text-[11px] font-bold"
                      >
                        Hapus
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <select
                        value={item.scope === "umum" ? "umum" : item.variant}
                        onChange={(e) => {
                          const val = e.target.value;
                          runBulkAction("move_variant", [item.id], {
                            scope: val === "umum" ? "umum" : "varian",
                            variant: val === "umum" ? "all" : val,
                          });
                        }}
                        className="flex-1 px-1.5 py-1 text-[10.5px] rounded-lg border border-gray-200 bg-gray-50 font-semibold text-gray-700"
                      >
                        <option value="umum">Tab: Umum</option>
                        <option value="fnb">Tab: F&amp;B</option>
                        <option value="kelontong">Tab: Kelontong</option>
                        <option value="laundry">Tab: Laundry</option>
                        <option value="bengkel">Tab: Bengkel</option>
                        <option value="salon">Tab: Salon</option>
                        <option value="apotek">Tab: Apotek</option>
                        <option value="fotocopy">Tab: Fotocopy</option>
                        <option value="servis">Tab: Servis</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setEditing({ ...item })}
                        className="px-2 py-1 rounded-lg border border-gray-200 text-[10.5px] font-semibold text-gray-600 hover:bg-gray-50"
                        title="Edit Prompt & Detail"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Fullscreen Lightbox */}
      {lightboxItem && (
        <div
          onClick={() => setLightboxItem(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col"
          >
            <div className="p-3 border-b flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-sm font-bold text-gray-900 truncate">{lightboxItem.title}</div>
                <div className="text-xs text-gray-500">
                  {lightboxItem.scope === "umum" ? "Tab Umum" : `Tab Varian: ${lightboxItem.variant.toUpperCase()}`} · {lightboxItem.category}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                className="px-3 py-1 rounded-lg bg-gray-100 text-xs font-bold"
              >
                Tutup
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-slate-950 flex items-center justify-center p-4">
              <img
                src={lightboxItem.preview_url}
                alt={lightboxItem.title}
                className="max-h-[66vh] object-contain rounded-lg"
              />
            </div>
            <div className="p-3 border-t flex items-center justify-between gap-2 bg-white">
              <button
                type="button"
                onClick={async () => {
                  const next = lightboxItem.status === "approved" ? "pending" : "approve";
                  await runBulkAction(next, [lightboxItem.id]);
                  setLightboxItem(null);
                }}
                className="flex-1 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
              >
                {lightboxItem.status === "approved" ? "✓ Sudah Dipakai (Batal)" : "✓ Pakai Template Ini"}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await runBulkAction("delete", [lightboxItem.id]);
                  setLightboxItem(null);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold"
              >
                🗑 Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Template Modal */}
      {editing && (
        <div
          onClick={() => setEditing(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-base font-bold text-gray-900">
                {editing.id ? "Edit Template Studio" : "Upload Template Baru"}
              </h4>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-xs font-bold text-gray-500 hover:text-gray-800"
              >
                Tutup
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Gambar Preview</label>
                <label className="block border-2 border-dashed border-gray-300 rounded-xl p-3 text-center cursor-pointer hover:border-emerald-500">
                  {editing.preview_base64 || editing.preview_url ? (
                    <img
                      src={editing.preview_base64 || editing.preview_url}
                      alt="Preview"
                      className="max-h-40 mx-auto rounded-lg object-contain"
                    />
                  ) : (
                    <span className="text-xs text-gray-500">Klik untuk pilih gambar (JPG/PNG/WebP)</span>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onPickPreviewFile(f);
                    }}
                  />
                </label>
              </div>
              <div className="space-y-2.5">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Judul Template</label>
                  <input
                    value={editing.title ?? ""}
                    onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                    placeholder="Contoh: Kinetic Stacked Poster"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-gray-300"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Tipe</label>
                    <select
                      value={editing.type ?? "photo"}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          type: e.target.value as "photo" | "video",
                          recommended_ratio: e.target.value === "video" ? "9:16" : editing.recommended_ratio || "4:5",
                        })
                      }
                      className="w-full px-2.5 py-2 text-xs rounded-xl border border-gray-300 bg-white"
                    >
                      <option value="photo">Foto / Poster</option>
                      <option value="video">Video</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Tab / Varian</label>
                    <select
                      value={editing.scope === "umum" ? "umum" : editing.variant ?? "fnb"}
                      onChange={(e) => {
                        const v = e.target.value;
                        setEditing({
                          ...editing,
                          scope: v === "umum" ? "umum" : "varian",
                          variant: v === "umum" ? "all" : v,
                        });
                      }}
                      className="w-full px-2.5 py-2 text-xs rounded-xl border border-gray-300 bg-white"
                    >
                      <option value="umum">Umum (Semua)</option>
                      <option value="fnb">Varian: F&amp;B</option>
                      <option value="kelontong">Varian: Kelontong</option>
                      <option value="laundry">Varian: Laundry</option>
                      <option value="bengkel">Varian: Bengkel</option>
                      <option value="salon">Varian: Salon</option>
                      <option value="apotek">Varian: Apotek</option>
                      <option value="fotocopy">Varian: Fotocopy</option>
                      <option value="servis">Varian: Servis</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Kategori</label>
                    <input
                      value={editing.category ?? ""}
                      onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                      placeholder="Editorial / Promo / Menu..."
                      className="w-full px-2.5 py-2 text-xs rounded-xl border border-gray-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Rasio Saran</label>
                    <select
                      value={editing.recommended_ratio ?? "9:16"}
                      onChange={(e) => setEditing({ ...editing, recommended_ratio: e.target.value })}
                      className="w-full px-2.5 py-2 text-xs rounded-xl border border-gray-300 bg-white"
                    >
                      {(editing.type === "video" ? VIDEO_RATIOS : IMAGE_RATIOS).map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Base Prompt Reusable (Otomatis diisi di Fase 2 untuk desain yang dipakai, atau edit manual kapan saja)
              </label>
              <textarea
                rows={5}
                value={editing.base_prompt ?? ""}
                onChange={(e) => setEditing({ ...editing, base_prompt: e.target.value })}
                placeholder="Kosongkan dulu jika masih tahap kurasi gambar..."
                className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-gray-300"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={savingForm}
                onClick={handleSaveTemplate}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
              >
                {savingForm ? "Menyimpan..." : "Simpan Template"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
