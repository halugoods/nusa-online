"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  getStoreByVariantSlugOrLegacy, getProducts, submitOrder, formatRupiah,
  CartItem, OnlineProduct, StoreSettings, getOrders, cancelOrder,
  OnlineOrder, getStoreTheme, normalizePhoneTo08, getPaymentMethods,
  getOrderTypes, getPickupOptions, getMemberSettings, getBranches, getPromos,
  getCustomer, PaymentMethod, SubmitOrderInput, Promo, Branch, OnlineCustomer,
  formatWA, memberLevelOf, tierDiscountPercent,
} from "@/lib/supabase";
import ProductCard from "@/components/ProductCard";

function favKeyFor(storeId?: string): string {
  return storeId ? `nusa_fav_${storeId}` : "nusa_fav";
}
function loadFavs(storeId?: string): number[] {
  try { return JSON.parse(localStorage.getItem(favKeyFor(storeId)) || "[]"); } catch { return []; }
}
function saveFavs(ids: number[], storeId?: string) {
  try { localStorage.setItem(favKeyFor(storeId), JSON.stringify(ids)); } catch {}
}

// ── Profil tersimpan otomatis (tanpa Google Client ID — pilihan user) ──
// Pembeli isi nama + WA sekali → localStorage nusa_online_profile →
// kunjungan berikut langsung terisi; "ganti profil" untuk edit ulang.
const PROFILE_KEY = "nusa_online_profile";
function loadProfile(): { name: string; phone: string } {
  try { return JSON.parse(localStorage.getItem(PROFILE_KEY) || '{"name":"","phone":""}'); } catch { return { name: "", phone: "" }; }
}
function saveProfile(name: string, phone: string) {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify({ name, phone })); } catch {}
}

export default function StorePage({ params }: { params: { variant: string; slug: string } }) {
  const { variant, slug } = params;

  const [store, setStore] = useState<StoreSettings | null>(null);
  const [products, setProducts] = useState<OnlineProduct[]>([]);
  const [categories, setCategories] = useState<string[]>(["Semua"]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("Semua");
  const [stockFilter, setStockFilter] = useState<"all" | "available" | "out">("all");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"home" | "favorites" | "history" | "member">("home");

  /* product detail modal */
  const [detailProduct, setDetailProduct] = useState<OnlineProduct | null>(null);
  const [detailQty, setDetailQty] = useState(1);
  const [detailNote, setDetailNote] = useState("");

  /* cart */
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutView, setCheckoutView] = useState(false);

  /* checkout */
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [payment, setPayment] = useState<PaymentMethod | null>(null);
  const [copiedBank, setCopiedBank] = useState(false);
  const [orderType, setOrderType] = useState("Ambil Sendiri");
  const [pickupTime, setPickupTime] = useState("Segera");
  const [branch, setBranch] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  /* promo + poin */
  const [promoCode, setPromoCode] = useState("");
  const [promo, setPromo] = useState<Promo | null>(null);
  const [promoErr, setPromoErr] = useState("");
  const [promos, setPromos] = useState<Promo[]>([]);
  const [customer, setCustomer] = useState<OnlineCustomer | null>(null);
  const [usePoints, setUsePoints] = useState(false);
  const [pointsError, setPointsError] = useState("");

  /* config */
  const [payMethods, setPayMethods] = useState<PaymentMethod[]>([]);
  const [orderTypes, setOrderTypes] = useState<string[]>(["Ambil Sendiri", "Delivery"]);
  const [pickupOptions, setPickupOptions] = useState<string[]>(["Segera"]);
  const [branches, setBranches] = useState<Branch[]>([]);

  /* success */
  const [lastInv, setLastInv] = useState("");
  const [lastWa, setLastWa] = useState("");
  const [success, setSuccess] = useState(false);

  /* favorites */
  const [favIds, setFavIds] = useState<number[]>([]);

  /* history */
  const [histPhone, setHistPhone] = useState("");
  const [orders, setOrders] = useState<OnlineOrder[]>([]);
  const [ordLoading, setOrdLoading] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setFavIds(loadFavs()); }, []);

  // Referral: ?ref=<phone> → dipakai sekali untuk order pertama customer baru.
  const refPhone = useRef("");
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      refPhone.current = normalizePhoneTo08(q.get("ref") || "");
    } catch {}
  }, []);

  // Load store + config + auto-fill profil tersimpan.
  useEffect(() => {
    if (!variant || !slug) return;
    getStoreByVariantSlugOrLegacy(variant, slug).then((s) => {
      if (!s) { setLoading(false); return; }
      setStore(s);
      setPayMethods(getPaymentMethods(s));
      setOrderTypes(getOrderTypes(s));
      setPickupOptions(getPickupOptions(s));
      setPayment(getPaymentMethods(s)[0] ?? null);
      setOrderType(getOrderTypes(s)[0] ?? "Ambil Sendiri");
      setPickupTime(getPickupOptions(s)[0] ?? "Segera");
      // Profil tersimpan → isi otomatis
      const prof = loadProfile();
      if (prof.name) setCustName(prof.name);
      if (prof.phone) {
        setCustPhone(prof.phone);
        setHistPhone(prof.phone);
      }
      getProducts(s.store_id).then((p) => {
        setProducts(p ?? []);
        const cats = Array.from(new Set((p ?? []).map((x) => x.category).filter(Boolean))) as string[];
        setCategories(["Semua", ...cats]);
        setLoading(false);
      });
      getBranches(s.store_id).then((b) => {
        setBranches(b ?? []);
        if ((b ?? []).length > 0) setBranch((b ?? [])[0].name);
      });
      getPromos(s.store_id).then((pr) => setPromos(pr ?? []));
      setFavIds(loadFavs(s.store_id));
      // Load member kalau nomor sudah tersimpan
      if (prof.phone) {
        getCustomer(s.store_id, prof.phone).then((c) => setCustomer(c));
      }
    });
  }, [variant, slug]);

  // Live toast pengganti alert() browser yang memblokir
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  // Debounced refresh data member/poin saat pembeli mengetik no WA di checkout
  useEffect(() => {
    if (!store?.store_id) return;
    const norm = normalizePhoneTo08(custPhone);
    if (!norm || norm.length < 9) return;
    const t = setTimeout(() => {
      getCustomer(store.store_id, norm).then((c) => {
        if (c) setCustomer(c);
      }).catch(() => {});
    }, 450);
    return () => clearTimeout(t);
  }, [custPhone, store?.store_id]);

  const theme = getStoreTheme(store);
  const isOpen = store?.is_active ?? false;

  /* ── member settings ── */
  const member = getMemberSettings(store ?? undefined);
  const pointEarnPercent = member.pointEarnPercent ?? 0;
  const pointRate = member.pointExchangeRate ?? 1000; // Rp per poin saat tukar
  const minRedeem = member.minRedeem ?? 500;
  const pointsWorth = Math.floor((customer?.points ?? 0) * (pointRate || 1));

  /* ── progress tier member (Gold/Platinum dari konfigurasi app) ── */
  const goldMin = member.goldMin ?? 1000;
  const platinumMin = member.platinumMin ?? 5000;
  const memberLevelNow = memberLevelOf(customer?.points ?? 0, { goldMin, platinumMin });
  // Progress bar: 0 → goldMin → platinumMin (Silver/Gold), 100% saat Platinum.
  const memberProgressPercent = memberLevelNow === "Platinum"
    ? 100
    : memberLevelNow === "Gold"
      ? Math.min(100, ((customer?.points ?? 0) / platinumMin) * 100)
      : Math.min(100, ((customer?.points ?? 0) / goldMin) * 100);
  const memberProgressLabel = customer
    ? memberLevelNow === "Platinum"
      ? "Level tertinggi — nikmati diskon member"
      : memberLevelNow === "Gold"
        ? `${platinumMin - (customer?.points ?? 0)} poin lagi ke Platinum`
        : `${goldMin - (customer?.points ?? 0)} poin lagi ke Gold`
    : "";

  // Link ajak teman (referral) — ?ref=<no WA customer>.
  const refLink = typeof window !== "undefined"
    ? `${window.location.origin}${window.location.pathname}?ref=${encodeURIComponent(customer?.phone || "")}`
    : "";

  /* ── cart helpers ── */
  const cartTotal = cart.reduce((s, i) => s + i.subtotal, 0);
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  const addToCart = (product: OnlineProduct, qtyToAdd = 1, noteToAdd?: string) => {
    if (!isOpen) {
      showToast("Maaf, toko sedang tutup sementara.");
      return;
    }
    const masterProd = products.find((p) => p.product_id === product.product_id) ?? product;
    const maxStock = typeof masterProd.stock === "number" ? masterProd.stock : 9999;
    if (maxStock <= 0) {
      showToast(`Stok ${masterProd.name} sedang habis.`);
      return;
    }
    setCart((prev) => {
      const ex = prev.find((c) => c.product_id === product.product_id);
      if (ex) {
        const nextQty = Math.min(maxStock, ex.qty + qtyToAdd);
        if (nextQty === ex.qty && qtyToAdd > 0) {
          showToast(`Maksimal stok tersedia untuk ${masterProd.name}: ${maxStock}`);
          return prev;
        }
        return prev.map((c) =>
          c.product_id === product.product_id
            ? {
                ...c,
                qty: nextQty,
                subtotal: nextQty * c.price,
                notes: noteToAdd !== undefined ? noteToAdd : c.notes,
              }
            : c,
        );
      }
      const initialQty = Math.min(maxStock, qtyToAdd);
      return [
        ...prev,
        {
          product_id: product.product_id,
          name: product.name,
          qty: initialQty,
          price: product.price,
          subtotal: product.price * initialQty,
          notes: noteToAdd,
        },
      ];
    });
  };

  const updateCartItemNote = (pid: number, note: string) => {
    setCart((prev) =>
      prev.map((c) => (c.product_id === pid ? { ...c, notes: note } : c)),
    );
  };

  const decCart = (pid: number) => {
    setCart((prev) => prev.map((c) => {
      if (c.product_id !== pid) return c;
      const n = c.qty - 1;
      return n <= 0 ? null : { ...c, qty: n, subtotal: n * c.price };
    }).filter(Boolean) as CartItem[]);
  };

  const clearCart = () => { setCart([]); setPromo(null); setPromoCode(""); setUsePoints(false); setPointsError(""); };

  const toggleFav = useCallback((pid: number) => {
    setFavIds((prev) => {
      const next = prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid];
      saveFavs(next, store?.store_id);
      return next;
    });
  }, [store?.store_id]);

  /* ── promo validation (quota, periode, minSpend, limitPerUser) ── */
  const applyPromo = (code: string) => {
    setPromoCode(code);
    setPromoErr("");
    const c = code.trim().toLowerCase();
    if (!c) { setPromo(null); return; }
    const found = promos.find((p) => p.code.toLowerCase() === c);
    if (!found) { setPromo(null); setPromoErr("Kode promo tidak ditemukan"); return; }
    if (found.quota != null && found.quota <= 0) { setPromo(null); setPromoErr("Kuota promo habis"); return; }
    if (found.start_date && new Date(found.start_date) > new Date()) { setPromo(null); setPromoErr("Promo belum mulai"); return; }
    if (found.end_date && new Date(found.end_date) < new Date()) { setPromo(null); setPromoErr("Promo sudah berakhir"); return; }
    if (cartTotal < found.min_spend) { setPromo(null); setPromoErr(`Min. belanja ${formatRupiah(found.min_spend)}`); return; }
    if (customer && found.limit_per_user) {
      const used = (customer.promo_history ?? []).filter((h) => h.promo_id === found.id).length;
      if (used >= found.limit_per_user) { setPromo(null); setPromoErr("Kode sudah dipakai limit Anda"); return; }
    }
    setPromo(found);
  };

  const promoDiscount = promo
    ? promo.type === "persen"
      ? Math.floor(cartTotal * promo.value / 100)
      : Math.min(promo.value, cartTotal)
    : 0;

  /* ── poin ── */
  const redeemable = Math.min(
    Math.floor((customer?.points ?? 0)),
    pointsWorth >= minRedeem ? Math.floor(cartTotal / (pointRate || 1)) : 0
  );
  const usedPointsVal = usePoints ? Math.max(0, redeemable) : 0;
  const pointsDiscount = usedPointsVal * (pointRate || 1);

  /* ── diskon tier member (Gold/Platinum otomatis) ── */
  const memberLevel = memberLevelOf(customer?.points ?? 0, {
    goldMin: member.goldMin,
    platinumMin: member.platinumMin,
  });
  const tierPercent = tierDiscountPercent(memberLevel, {
    goldPercent: member.goldPercent,
    platinumPercent: member.platinumPercent,
  });
  const tierDiscount = customer && tierPercent > 0
    ? Math.floor((cartTotal - promoDiscount - pointsDiscount) * tierPercent / 100)
    : 0;

  /* ── delivery ongkir (mendukung Delivery / Antar / Kurir) ── */
  const isDeliveryType = /delivery|antar|kurir/i.test(orderType || "");
  const deliveryFee = isDeliveryType ? (store?.delivery_fee ?? 0) : 0;
  const handlingFee = payment?.handling_fee ?? 0;
  const grandTotal = Math.max(0, cartTotal - promoDiscount - pointsDiscount - tierDiscount + deliveryFee + handlingFee);

  /* ── order ── */
  const handleSubmit = async () => {
    if (!isOpen) return showToast("Maaf, toko sedang tutup sementara.");
    if (!custName.trim()) return showToast("Nama wajib diisi");
    const normPhone = normalizePhoneTo08(custPhone);
    if (!normPhone) return showToast("Nomor WhatsApp wajib diisi");
    if (cart.length === 0) return showToast("Keranjang masih kosong");
    if (branches.length > 0 && !branch) return showToast("Pilih cabang terlebih dahulu");
    // Simpan profil otomatis
    saveProfile(custName.trim(), normPhone);
    setSubmitting(true);
    try {
      const input: SubmitOrderInput = {
        customerName: custName.trim(),
        customerPhone: normPhone,
        items: cart,
        subtotal: cartTotal,
        discount: tierDiscount,
        promoCode: promo?.code ?? "",
        handlingFee: handlingFee,
        total: grandTotal,
        paymentMethod: payment?.name ?? "Tunai",
        pickupTime: isDeliveryType ? (pickupTime === "Segera" ? "Segera (Delivery)" : pickupTime) : pickupTime,
        branch: branches.length > 0 ? branch : "Pusat",
        notes: notes,
        orderType,
        usedPoints: usedPointsVal,
        usedPromoId: promo?.id ?? null,
        promoDiscount,
        referredBy: refPhone.current,
      };
      const res = await submitOrder(store!.store_id, input);
      setLastInv(res?.invoice ?? "");
      setLastWa(res?.whatsappUrl ?? "");
      clearCart(); setCartOpen(false); setCheckoutView(false); setSuccess(true);
    } catch (e: any) {
      showToast("Gagal: " + (e.message ?? "Coba lagi"));
    }
    setSubmitting(false);
  };

  /* ── history ── */
  const searchOrders = async (overridePhone?: string | unknown) => {
    const raw = typeof overridePhone === "string" ? overridePhone : histPhone;
    const p = normalizePhoneTo08(raw);
    if (!p || !store) return;
    setOrdLoading(true);
    try {
      const data = await getOrders(store.store_id, p);
      setOrders(data ?? []);
    } catch { showToast("Gagal memuat riwayat pesanan"); }
    setOrdLoading(false);
  };

  const cancelOrd = async (oid: number) => {
    if (!confirm("Yakin batalkan?")) return;
    await cancelOrder(store!.store_id, oid, histPhone);
    searchOrders();
  };

  /* ── filter & sorting: produk tersedia selalu di atas ── */
  const categoryProducts = products.filter((p) => category === "Semua" || p.category === category);
  const availableCount = categoryProducts.filter((p) => p.stock > 0).length;
  const outCount = categoryProducts.filter((p) => p.stock <= 0).length;

  const filtered = products
    .filter((p) => {
      if (category !== "Semua" && p.category !== category) return false;
      if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
      if (stockFilter === "available" && p.stock <= 0) return false;
      if (stockFilter === "out" && p.stock > 0) return false;
      return true;
    })
    .sort((a, b) => {
      // Produk yang tersedia (stock > 0) selalu di atas produk yang habis (stock <= 0)
      const aAvailable = a.stock > 0 ? 1 : 0;
      const bAvailable = b.stock > 0 ? 1 : 0;
      if (aAvailable !== bAvailable) {
        return bAvailable - aAvailable;
      }
      return (a.name || "").localeCompare(b.name || "");
    });
  const favProducts = products.filter((p) => favIds.includes(p.product_id));

  const cssVars = {
    "--primary": theme.primary,
    "--primary-dark": theme.dark,
    "--primary-soft": theme.soft,
  } as React.CSSProperties;

  /* ── loading ── */
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-10 h-10 border-[3px] border-[var(--primary)] border-t-transparent rounded-full animate-spin" style={{ borderTopColor: theme.primary }} />
      </div>
    );
  }

  /* ── not found ── */
  if (!store) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-8 text-center">
        <div>
          <div className="w-20 h-20 mx-auto mb-4 rounded-3xl flex items-center justify-center text-3xl text-white font-extrabold"
            style={{ background: `linear-gradient(135deg, ${theme.primary}, ${theme.dark})` }}>N</div>
          <h1 className="text-xl font-extrabold text-text-primary">Toko Tidak Ditemukan</h1>
          <p className="text-text-tertiary text-sm mt-2">
            Link <b className="text-text-secondary">{variant}/{slug}</b> tidak aktif atau belum dibuat.
          </p>
          <button
            onClick={() => window.location.href = "/"}
            className="mt-6 px-6 py-3 rounded-[14px] text-white text-sm font-bold active:opacity-90 transition-all"
            style={{ background: `linear-gradient(135deg, ${theme.primary}, ${theme.dark})` }}
          >Kembali ke NUSA</button>
        </div>
      </div>
    );
  }

  /* ── success view ── */
  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-8">
        <div className="text-center max-w-sm">
          <div className="mb-4">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2" className="mx-auto">
              <path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/>
            </svg>
          </div>
          <h1 className="text-2xl font-extrabold text-text-primary">Pesanan Berhasil!</h1>
          <p className="text-lg font-extrabold mt-1" style={{ color: theme.primary }}>#{lastInv}</p>
          <p className="text-text-secondary text-sm mt-2">
            {payment?.name && !String(payment?.name).toLowerCase().includes("tunai")
              ? "Pesanan Anda menunggu verifikasi pembayaran. Kirim bukti via WhatsApp ke toko."
              : "Pesanan Anda sedang diproses."}
          </p>
          {lastWa && (
            <a href={lastWa} target="_blank" rel="noreferrer"
              className="block mt-3 text-white rounded-[14px] py-3.5 text-sm font-bold active:opacity-90"
              style={{ background: `linear-gradient(135deg, #10B981, #059669)` }}>
              Kirim Bukti via WhatsApp
            </a>
          )}
          <div className="flex gap-3 mt-6">
            <button onClick={() => { setSuccess(false); setTab("home"); }} className="flex-1 border-[1.5px] border-divider rounded-[14px] py-3.5 text-sm font-semibold text-text-secondary active:bg-background transition-colors">
              Kembali
            </button>
            <button onClick={() => { setHistPhone(custPhone); setSuccess(false); setTab("history"); searchOrders(custPhone); }} className="flex-1 text-white rounded-[14px] py-3.5 text-sm font-bold active:opacity-90 active:scale-[0.98] transition-all"
              style={{ background: `linear-gradient(135deg, ${theme.primary}, ${theme.dark})` }}>
              Lacak Pesanan
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-background pb-24 max-w-[480px] mx-auto" style={cssVars}>
      {toastMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-[90vw] px-4 py-2.5 rounded-full bg-slate-900 text-white text-xs font-semibold shadow-lg">
          {toastMsg}
        </div>
      )}
      {/* ═══════ HEADER (match Flutter StorefrontScreen header) ═══════ */}
      <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur-lg border-b border-divider">
        <div className="flex items-start gap-3 px-3 py-3">
          {/* Logo avatar — gradient N (fallback bila logo_url kosong) */}
          {store.logo_url ? (
            <img src={store.logo_url} alt="logo" className="w-11 h-11 rounded-md object-cover flex-shrink-0"
              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
          ) : (
            <div className="w-11 h-11 rounded-md flex items-center justify-center flex-shrink-0"
              style={{ background: `linear-gradient(135deg, ${theme.primary}, ${theme.dark})`, boxShadow: `0 4px 8px ${theme.primary}40` }}>
              <span className="text-white text-[22px] font-extrabold">N</span>
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-extrabold text-text-primary truncate">{store.store_name}</h1>
            <div className="flex items-center gap-2 mt-0.5">
              <span className={`w-[7px] h-[7px] rounded-full ${isOpen ? "bg-success" : "bg-error"}`} />
              <span className="text-[11px] text-text-tertiary">
                {isOpen ? "Buka" : "Tutup"} {store.open_hours ? `· ${store.open_hours}` : "· Online Order"}
              </span>
            </div>
            {store.description && (
              <p className="text-[12px] text-text-secondary line-clamp-2 mt-1 leading-snug">{store.description}</p>
            )}
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              {store.address && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(store.address)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-text-tertiary hover:text-text-primary hover:underline group"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-error flex-shrink-0">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  <span className="truncate max-w-[170px]">{store.address}</span>
                </a>
              )}
              {store.whatsapp && (
                <a
                  href={`https://wa.me/${formatWA(store.whatsapp)}?text=${encodeURIComponent(`Halo ${store.store_name}, saya ingin bertanya seputar produk di toko online.`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 active:scale-95 transition-all"
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.842-.981z"/>
                  </svg>
                  Chat Penjual
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  const url = window.location.href;
                  if (navigator.share) {
                    navigator.share({
                      title: store.store_name,
                      text: `Kunjungi toko online ${store.store_name}`,
                      url,
                    }).catch(() => {});
                  } else if (navigator.clipboard) {
                    navigator.clipboard.writeText(url);
                    alert("Link toko online berhasil disalin!");
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-text-secondary bg-surface border border-divider hover:bg-input-fill active:scale-95 transition-all cursor-pointer"
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                </svg>
                Bagikan
              </button>
            </div>
          </div>
          {/* Cart icon button */}
          <button onClick={() => setCartOpen(true)} className="relative w-11 h-11 rounded-[14px] bg-input-fill flex items-center justify-center flex-shrink-0 active:scale-95 active:bg-divider transition-all">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1F2937" strokeWidth="2" strokeLinecap="round">
              <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/>
            </svg>
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full text-white text-[10px] font-extrabold flex items-center justify-center px-1"
                style={{ background: theme.primary }}>
                {cartCount > 9 ? "9+" : cartCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* ═══════ SEARCH ═══════ */}
      {tab === "home" && (
        <div className="px-3 pt-2 pb-1">
          <div className="flex items-center gap-2 h-11 bg-input-fill rounded-[14px] px-3">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="2">
              <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
            </svg>
            <input
              ref={searchRef} type="text" placeholder="Cari menu..." value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 bg-transparent outline-none text-sm text-text-primary placeholder:text-text-tertiary"
            />
          </div>
        </div>
      )}

      {/* ═══════ PROMO VOUCHER BANNER (JIKA ADA PROMO TOKO AKTIF) ═══════ */}
      {tab === "home" && promos.length > 0 && (
        <div className="px-3 pt-2 pb-1">
          <div className="flex gap-2.5 overflow-x-auto scrollbar-none py-1">
            {promos.map((pr) => {
              const isApplied = promo?.id === pr.id;
              return (
                <div
                  key={pr.id}
                  className="flex-shrink-0 w-[240px] p-2.5 rounded-xl border border-divider bg-surface shadow-sm relative overflow-hidden flex flex-col justify-between"
                  style={{
                    borderColor: isApplied ? "var(--primary)" : undefined,
                    background: isApplied ? "var(--primary-soft)" : undefined,
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 uppercase tracking-wide">
                          PROMO
                        </span>
                        <span className="text-[12px] font-black text-text-primary truncate">
                          {pr.code}
                        </span>
                      </div>
                      <p className="text-[11px] text-text-secondary mt-0.5 font-medium line-clamp-1">
                        {pr.title || `Hemat ${pr.type === "persen" ? `${pr.value}%` : formatRupiah(pr.value)}`}
                      </p>
                    </div>
                    <span className="text-[13px] font-black text-rose-600 dark:text-rose-400 whitespace-nowrap">
                      {pr.type === "persen" ? `-${pr.value}%` : `-${formatRupiah(pr.value)}`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-divider/60">
                    <span className="text-[10px] text-text-tertiary">
                      {pr.min_spend > 0 ? `Min. ${formatRupiah(pr.min_spend)}` : "Tanpa min. belanja"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (isApplied) {
                          setPromo(null);
                          setPromoCode("");
                        } else {
                          applyPromo(pr.code);
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all active:scale-95 cursor-pointer"
                      style={{
                        background: isApplied ? "var(--primary)" : "var(--primary-soft)",
                        color: isApplied ? "#fff" : "var(--primary)",
                      }}
                    >
                      {isApplied ? "Dipakai ✓" : "Pakai"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ═══════ CATEGORY CHIPS (dinamis dari kategori produk asli) ═══════ */}
      {tab === "home" && (
        <div className="flex gap-2 px-3 py-2 overflow-x-auto scrollbar-none">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`px-[18px] py-[9px] rounded-full text-[13px] font-bold whitespace-nowrap transition-all active:scale-95 ${
                category === c
                  ? "text-white"
                  : "bg-surface text-text-secondary border border-divider"
              }`}
              style={category === c ? { background: theme.primary, boxShadow: `0 2px 8px ${theme.primary}40` } : undefined}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      {/* ═══════ STOCK AVAILABILITY FILTER (Tersedia / Habis) ═══════ */}
      {tab === "home" && (
        <div className="flex items-center gap-1.5 px-3 py-1 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setStockFilter("all")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer ${
              stockFilter === "all"
                ? "bg-text-primary text-background shadow-sm"
                : "bg-input-fill text-text-secondary border border-divider hover:text-text-primary"
            }`}
          >
            <span>Semua Stok</span>
            <span className="text-[10px] font-semibold opacity-75">
              ({categoryProducts.length})
            </span>
          </button>
          <button
            onClick={() => setStockFilter("available")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer ${
              stockFilter === "available"
                ? "bg-emerald-600 text-white shadow-sm"
                : "bg-input-fill text-text-secondary border border-divider hover:text-emerald-600"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
            <span>Tersedia</span>
            <span className="text-[10px] font-semibold opacity-85">
              ({availableCount})
            </span>
          </button>
          <button
            onClick={() => setStockFilter("out")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer ${
              stockFilter === "out"
                ? "bg-rose-600 text-white shadow-sm"
                : "bg-input-fill text-text-secondary border border-divider hover:text-rose-600"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
            <span>Habis</span>
            <span className="text-[10px] font-semibold opacity-85">
              ({outCount})
            </span>
          </button>
        </div>
      )}

      {/* ═══════ PRODUCT GRID (match Flutter 2-column GridView) ═══════ */}
      <div className="px-3 pt-1">
        {tab === "home" && (
          filtered.length === 0 ? (
            <div className="text-center py-12">
              <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="1" opacity=".5" className="mx-auto mb-3"><rect x="2" y="2" width="20" height="20" rx="2"/><line x1="2" y1="8" x2="22" y2="8"/><line x1="8" y1="2" x2="8" y2="22"/></svg>
              <p className="text-sm font-semibold text-text-secondary">Belum ada produk</p>
              <p className="text-xs text-text-tertiary mt-1">Produk akan muncul di sini</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {filtered.map((p) => (
                <ProductCard
                  key={p.product_id} product={p}
                  onAddToCart={addToCart}
                  onOpenDetail={(prod) => {
                    setDetailProduct(prod);
                    setDetailQty(1);
                    setDetailNote("");
                  }}
                  cartQty={cart.find((c) => c.product_id === p.product_id)?.qty ?? 0}
                  onDecrement={(pid) => decCart(pid)}
                  onIncrement={(pid) => addToCart(p)}
                  isFav={favIds.includes(p.product_id)}
                  onToggleFav={toggleFav}
                />
              ))}
            </div>
          )
        )}

        {/* FAVORITES */}
        {tab === "favorites" && (
          favProducts.length === 0 ? (
            <div className="text-center py-12">
              <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="1" opacity=".5" className="mx-auto mb-3"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg>
              <p className="text-sm font-semibold text-text-secondary">Belum ada favorit</p>
              <p className="text-xs text-text-tertiary mt-1">Tap hati di produk untuk menambahkan</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {favProducts.map((p) => (
                <ProductCard
                  key={p.product_id} product={p}
                  onAddToCart={addToCart}
                  onOpenDetail={(prod) => {
                    setDetailProduct(prod);
                    setDetailQty(1);
                    setDetailNote("");
                  }}
                  cartQty={cart.find((c) => c.product_id === p.product_id)?.qty ?? 0}
                  onDecrement={(pid) => decCart(pid)}
                  onIncrement={(pid) => addToCart(p)}
                  isFav={true} onToggleFav={toggleFav}
                />
              ))}
            </div>
          )
        )}

        {/* HISTORY */}
        {tab === "history" && (
          <>
            <div className="bg-surface rounded-lg p-4 border border-divider mb-3">
              <p className="text-xs font-bold text-text-secondary mb-2">NOMOR WHATSAPP</p>
              <div className="flex gap-2">
                <input
                  placeholder="0812-3456-7890" value={histPhone}
                  onChange={(e) => setHistPhone(e.target.value)}
                  className="flex-1 px-3 h-11 rounded-[10px] border border-divider text-sm text-text-primary outline-none focus:border-[var(--primary)] transition-colors"
                />
                <button onClick={searchOrders} disabled={ordLoading}
                  className="text-white text-sm font-bold px-5 h-11 rounded-[10px] active:opacity-90 disabled:opacity-50 transition-all"
                  style={{ background: theme.primary }}>
                  {ordLoading ? "..." : "Cari"}
                </button>
              </div>
            </div>

            {orders.length === 0 && histPhone && !ordLoading && (
              <div className="text-center py-10">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="1" opacity=".5" className="mx-auto mb-3"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/></svg>
                <p className="text-sm font-semibold text-text-secondary">Tidak ada pesanan</p>
              </div>
            )}

            {orders.length > 0 && (
              <div className="space-y-2.5">
                {orders.map((o) => {
                  const items = (o.items ?? []) as any[];
                  return (
                    <div key={o.id} className="bg-surface p-4 rounded-[14px] border border-divider">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <p className="text-xs text-text-tertiary font-bold">#{o.invoice}</p>
                          <p className="text-sm font-semibold text-text-primary mt-1">{items.map((i: any) => `${i.qty}x ${i.name}`).join(", ")}</p>
                        </div>
                        <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                          o.status === "Online Baru" ? "bg-info/10 text-info" :
                          o.status === "Menunggu Verifikasi Pembeli" ? "bg-warning/10 text-warning" :
                          o.status === "Disiapkan" || o.status === "Siap Diambil" ? "bg-warning/10 text-warning" :
                          o.status === "Lunas" ? "bg-success/10 text-success" :
                          "bg-error/10 text-error"
                        }`}>{o.status}</span>
                      </div>
                      <div className="flex justify-between items-end">
                        <div>
                          <p className="text-xs text-text-secondary">{new Date(o.created_at).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })}</p>
                          <p className="text-xs text-text-secondary font-medium mt-0.5">{o.payment_method}{o.order_type ? ` · ${o.order_type}` : ""}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-extrabold" style={{ color: theme.primary }}>{formatRupiah(o.total)}</p>
                          {(o.status === "Online Baru" || o.status === "Menunggu Verifikasi Pembeli") && (
                            <button onClick={() => cancelOrd(o.id)} className="text-xs text-error font-bold mt-1 hover:underline">Batalkan</button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* MEMBER */}
        {tab === "member" && (
          <>
            {/* Profil member: poin + level + progress tier */}
            {customer ? (
              <div className="space-y-3">
                <div className="rounded-[18px] p-4 text-white relative overflow-hidden"
                  style={{ background: `linear-gradient(135deg, ${theme.primary}, ${theme.dark})` }}>
                  <p className="text-[11px] font-bold text-white/80 tracking-[.5px]">MEMBER NUSA</p>
                  <p className="text-lg font-extrabold mt-1">{customer.name}</p>
                  <p className="text-[11px] text-white/80">{customer.phone}</p>
                  <div className="flex items-end justify-between mt-3">
                    <div>
                      <p className="text-3xl font-black">{customer.points}</p>
                      <p className="text-[11px] text-white/80">poin</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-white/80">LEVEL</p>
                      <p className="text-base font-extrabold">{customer.level}</p>
                    </div>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-white/25 overflow-hidden">
                    <div className="h-full rounded-full bg-white" style={{ width: `${memberProgressPercent}%` }} />
                  </div>
                  <p className="text-[11px] text-white/85 mt-1.5">{memberProgressLabel}</p>
                </div>

                {/* Info tier */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { lvl: "Silver", min: 0, pct: 0 },
                    { lvl: "Gold", min: goldMin, pct: member.goldPercent ?? 2 },
                    { lvl: "Platinum", min: platinumMin, pct: member.platinumPercent ?? 5 },
                  ].map((t) => (
                    <div key={t.lvl} className={`rounded-[14px] border p-3 ${customer.level === t.lvl ? "border-[var(--primary)]" : "border-divider"}`}
                      style={customer.level === t.lvl ? { background: theme.soft } : undefined}>
                      <p className={`text-[13px] font-extrabold ${customer.level === t.lvl ? "" : "text-text-secondary"}`}
                        style={customer.level === t.lvl ? { color: theme.dark } : undefined}>{t.lvl}</p>
                      <p className="text-[10px] text-text-tertiary mt-0.5">{t.min === 0 ? "Mulai" : `${t.min.toLocaleString("id-ID")}+ poin`}</p>
                      <p className="text-[10px] font-bold mt-0.5" style={{ color: theme.primary }}>Diskon {t.pct}%</p>
                    </div>
                  ))}
                </div>

                {/* Kupon saya (dipakai via promo_history) */}
                <p className="text-[11px] font-bold text-text-secondary tracking-[.5px] pt-1">KUPON SAYA</p>
                {promos.length === 0 ? (
                  <div className="text-center py-8 bg-surface rounded-[14px] border border-divider">
                    <p className="text-sm font-semibold text-text-secondary">Belum ada kupon</p>
                    <p className="text-xs text-text-tertiary mt-1">Toko belum menambahkan promo</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {promos.map((pr) => {
                      const usedCount = (customer.promo_history ?? []).filter((h: any) => h.promo_id === pr.id).length;
                      const usedUp = pr.limit_per_user ? usedCount >= pr.limit_per_user : false;
                      const expired = pr.end_date && new Date(pr.end_date) < new Date();
                      return (
                        <div key={pr.id} className={`bg-surface p-3.5 rounded-[14px] border ${usedUp || expired ? "border-divider opacity-60" : "border-[var(--primary)]"}`}>
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-extrabold" style={{ color: usedUp || expired ? undefined : theme.primary }}>{pr.code}</p>
                              <p className="text-[11px] text-text-secondary mt-0.5">{pr.title}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-[13px] font-extrabold text-text-primary">{pr.type === "persen" ? `-${pr.value}%` : `-${formatRupiah(pr.value)}`}</p>
                              <p className="text-[10px] text-text-tertiary mt-0.5">
                                {expired ? "Kadaluarsa" : usedUp ? `Sudah dipakai ${usedCount}x` : `Min. ${formatRupiah(pr.min_spend)}`}
                              </p>
                            </div>
                          </div>
                          {!usedUp && !expired && (
                            <button onClick={() => { setPromoCode(pr.code); applyPromo(pr.code); setTab("home"); }}
                              className="mt-2 text-[11px] font-bold px-3 py-1.5 rounded-lg text-white active:opacity-90 transition-all"
                              style={{ background: theme.primary }}>
                              Pakai kupon ini
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Ajak teman (referral) */}
                <div className="rounded-[14px] border border-divider bg-surface p-3.5">
                  <p className="text-[12px] font-extrabold text-text-primary">Ajak Teman</p>
                  <p className="text-[11px] text-text-secondary mt-0.5">Bagikan link ini — teman dapat diskon/poin referral saat belanja pertama.</p>
                  <div className="flex items-center gap-2 mt-2.5">
                    <div className="flex-1 bg-input-fill border border-divider rounded-[10px] px-3 py-2.5 overflow-hidden">
                      <p className="text-[11px] text-text-tertiary truncate">{refLink}</p>
                    </div>
                    <button onClick={() => { navigator.clipboard?.writeText(refLink); alert("Link referral disalin!"); }}
                      className="text-white text-[12px] font-bold px-4 py-2.5 rounded-[10px] active:opacity-90 transition-all"
                      style={{ background: theme.primary }}>
                      Salin
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-12">
                <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="1" opacity=".5" className="mx-auto mb-3"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                <p className="text-sm font-semibold text-text-secondary">Belum jadi member</p>
                <p className="text-xs text-text-tertiary mt-1">Masukkan nomor WhatsApp di form pemesanan untuk mulai mengumpulkan poin.</p>
                <button onClick={() => { setCheckoutView(true); setCartOpen(true); setTab("home"); }}
                  className="mt-4 text-white text-sm font-bold px-6 py-3 rounded-[14px] active:opacity-90 transition-all"
                  style={{ background: theme.primary }}>
                  Mulai Belanja
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* ═══════ CART BAR (match Flutter _buildCartBar) ═══════ */}
      {cartCount > 0 && tab === "home" && !cartOpen && (
        <div className="fixed bottom-[72px] left-0 right-0 z-40 max-w-[480px] mx-auto px-3">
          <button onClick={() => setCartOpen(true)} className="w-full flex items-center px-[18px] py-[14px] rounded-xl shadow-bar active:scale-[0.98] transition-all"
            style={{ background: `linear-gradient(90deg, ${theme.primary}, ${theme.dark})` }}>
            <div className="flex-1 text-left">
              <p className="text-xs text-white/85">{cartCount} item</p>
              <p className="text-xl font-extrabold text-white tracking-[-0.5px]">{formatRupiah(cartTotal)}</p>
            </div>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.7)" strokeWidth="2" className="mr-2"><path d="M6 9l6 6 6-6"/></svg>
            <span className="text-white text-[15px] font-bold px-7 py-[14px] rounded-[14px] active:scale-95 transition-transform"
              style={{ background: "rgba(255,255,255,.18)" }}>Bayar</span>
          </button>
        </div>
      )}

      {/* ═══════ BOTTOM NAV ═══════ */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 max-w-[480px] mx-auto bg-surface/95 backdrop-blur-xl border-t border-divider flex">
        {([
          { id: "home" as const, label: "Beranda", svg: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg> },
          { id: "favorites" as const, label: "Favorit", svg: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg> },
          { id: "history" as const, label: "Riwayat", svg: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg> },
          { id: "member" as const, label: "Member", svg: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg> },
        ]).map(({ id, label, svg }) => (
          <button
            key={id}
            onClick={() => { setTab(id); setCartOpen(false); }}
            className={`flex-1 flex flex-col items-center py-2 transition-colors ${tab === id ? "" : "text-text-tertiary"}`}
            style={tab === id ? { color: theme.primary } : undefined}
          >
            {svg}
            <span className="text-[11px] font-semibold mt-0.5">{label}</span>
            {tab === id && <div className="w-5 h-[3px] rounded-full mt-1" style={{ background: theme.primary }} />}
            {tab !== id && <div className="w-5 h-[3px] mt-1" />}
          </button>
        ))}
      </nav>

      {/* ═══════ CART SHEET ═══════ */}
      {cartOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-black/45 backdrop-blur-sm animate-fade-in" onClick={() => { setCartOpen(false); setCheckoutView(false); }} />
          <div className="fixed inset-x-0 bottom-0 z-50 max-w-[480px] mx-auto animate-slide-up">
            <div className="bg-surface rounded-t-xl max-h-[82dvh] flex flex-col shadow-2xl">
              {/* Handle */}
              <div className="flex justify-center pt-2.5 pb-1">
                <div className="w-10 h-1 rounded-full bg-divider" />
              </div>
              {/* Header */}
              <div className="flex items-center justify-between px-4 pb-2">
                <h2 className="text-base font-bold text-text-primary">Keranjang</h2>
                {cart.length > 0 && <button onClick={clearCart} className="text-[13px] font-semibold" style={{ color: theme.primary }}>Kosongkan</button>}
              </div>

              <div className="flex-1 overflow-y-auto px-4">
                {cart.length === 0 ? (
                  <div className="text-center py-8">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="1" opacity=".5" className="mx-auto mb-3"><path d="M4 4h16l1.33 13.34A2 2 0 0119.34 20H4.66a2 2 0 01-1.99-2.34L4 4z"/><path d="M9 4V2h6v2"/></svg>
                    <p className="text-sm font-semibold text-text-secondary">Keranjang masih kosong</p>
                  </div>
                ) : (
                  <div className="space-y-2 pb-4">
                    {cart.map((item) => (
                      <div key={item.product_id} className="p-3 rounded-[14px] border border-border-subtle bg-surface">
                        <div className="flex items-center gap-0">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-text-primary truncate">{item.name}</p>
                            <p className="text-xs text-text-secondary mt-0.5">{formatRupiah(item.price)}</p>
                          </div>
                          {/* Qty stepper (match _CartItemTile / storefront cart) */}
                          <div className="flex items-center h-8 border border-divider rounded-[10px] bg-background flex-shrink-0">
                            <button onClick={() => decCart(item.product_id)} className="w-[30px] h-8 flex items-center justify-center text-text-secondary">
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14"/></svg>
                            </button>
                            <span className="text-[13px] font-bold text-text-primary">{item.qty}</span>
                            <button onClick={() => addToCart({ product_id: item.product_id, name: item.name, price: item.price } as OnlineProduct)} className="w-[30px] h-8 flex items-center justify-center text-text-secondary">
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14"/></svg>
                            </button>
                          </div>
                          <span className="text-sm font-semibold ml-2 min-w-[70px] text-right" style={{ color: theme.primary }}>{formatRupiah(item.subtotal)}</span>
                        </div>
                        {/* Item note input */}
                        <div className="mt-2 pt-1.5 border-t border-divider/60 flex items-center gap-1.5">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-text-tertiary flex-shrink-0">
                            <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                          </svg>
                          <input
                            type="text"
                            placeholder="Catatan item (cth: tanpa es, pedas sedang)..."
                            value={item.notes ?? ""}
                            onChange={(e) => updateCartItemNote(item.product_id, e.target.value)}
                            className="flex-1 text-[11px] bg-transparent outline-none text-text-primary placeholder:text-text-tertiary"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer */}
              {cart.length > 0 && (
                <div className="border-t border-divider bg-background px-4 py-3">
                  {!checkoutView ? (
                    <>
                      <div className="flex justify-between items-center py-3">
                        <span className="text-sm font-semibold text-text-secondary">{cartCount} item</span>
                        <span className="text-base font-extrabold" style={{ color: theme.primary }}>{formatRupiah(cartTotal)}</span>
                      </div>
                      <button onClick={() => setCheckoutView(true)} className="w-full text-white rounded-[14px] py-3.5 text-[15px] font-bold active:opacity-90 active:scale-[0.98] transition-all"
                        style={{ background: `linear-gradient(135deg, ${theme.primary}, ${theme.dark})` }}>
                        Lanjutkan Pesanan
                      </button>
                    </>
                  ) : (
                    /* Checkout form (match Flutter _showCheckoutSheet) */
                    <div className="space-y-3 max-h-[50vh] overflow-y-auto pb-2">
                      <p className="text-lg font-bold text-text-primary">Selesaikan Pembayaran</p>

                      {/* Ringkasan total + member */}
                      <div className="bg-surface rounded-[14px] border border-divider p-3.5">
                        <p className="text-[32px] font-extrabold tracking-[-1px]" style={{ color: theme.primary }}>{formatRupiah(grandTotal)}</p>
                        {(promoDiscount > 0 || pointsDiscount > 0 || tierDiscount > 0 || deliveryFee > 0 || handlingFee > 0) && (
                          <div className="mt-1.5 space-y-1">
                            <p className="text-[11px] text-text-tertiary">Subtotal {formatRupiah(cartTotal)}</p>
                            {promoDiscount > 0 && <p className="text-[11px] text-success">Kupon {promo?.code}: -{formatRupiah(promoDiscount)}</p>}
                            {pointsDiscount > 0 && <p className="text-[11px] text-success">Poin: -{formatRupiah(pointsDiscount)}</p>}
                            {tierDiscount > 0 && <p className="text-[11px] text-success">Diskon Member ({memberLevel} -{tierPercent}%): -{formatRupiah(tierDiscount)}</p>}
                            {deliveryFee > 0 && <p className="text-[11px] text-text-tertiary">Ongkir: +{formatRupiah(deliveryFee)}</p>}
                            {handlingFee > 0 && <p className="text-[11px] text-text-tertiary">Biaya {payment?.name}: +{formatRupiah(handlingFee)}</p>}
                          </div>
                        )}
                        {/* Profil member */}
                        {customer && (
                          <div className="mt-2 pt-2 border-t border-divider">
                            <div className="flex items-center justify-between">
                              <p className="text-xs font-bold text-text-secondary">Member · {customer.level}</p>
                              <p className="text-xs font-bold" style={{ color: theme.primary }}>{customer.points} poin</p>
                            </div>
                            <div className="mt-1.5 h-1.5 rounded-full bg-divider overflow-hidden">
                              <div className="h-full rounded-full" style={{ width: `${memberProgressPercent}%`, background: theme.primary }} />
                            </div>
                            {memberProgressLabel && (
                              <p className="text-[11px] text-text-tertiary mt-1.5">{memberProgressLabel}</p>
                            )}
                            {pointEarnPercent > 0 && (
                              <p className="text-[11px] text-text-tertiary mt-1">Dapat {Math.floor(grandTotal * pointEarnPercent / 100)} poin dari pesanan ini</p>
                            )}
                          </div>
                        )}
                      </div>

                      {/* DATA PEMESAN + profil tersimpan */}
                      <p className="text-[11px] font-bold text-text-secondary tracking-[.5px]">DATA PEMESAN</p>
                      <div className="flex items-center gap-2 bg-input-fill border border-divider rounded-md px-3 h-[50px]">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                        <input value={custName} onChange={(e) => { setCustName(e.target.value); saveProfile(e.target.value, custPhone); }} placeholder="Nama Anda" className="flex-1 bg-transparent outline-none text-sm text-text-primary placeholder:text-text-tertiary" />
                      </div>
                      <div className="flex items-center gap-2 bg-input-fill border border-divider rounded-md px-3 h-[50px]">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="2"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z"/></svg>
                        <input value={custPhone} onChange={(e) => { const n = normalizePhoneTo08(e.target.value); setCustPhone(n); saveProfile(custName, n); }} placeholder="0812-3456-7890" type="tel" className="flex-1 bg-transparent outline-none text-sm text-text-primary placeholder:text-text-tertiary" />
                      </div>
                      {loadProfile().name && (
                        <p className="text-[10px] text-text-tertiary -mt-1">Profil tersimpan otomatis — edit untuk ganti</p>
                      )}

                      {/* TIPE ORDER: Ambil Sendiri / Delivery */}
                      <p className="text-[11px] font-bold text-text-secondary tracking-[.5px]">TIPE PESANAN</p>
                      <div className="flex gap-2">
                        {orderTypes.map((t) => (
                          <button key={t} onClick={() => setOrderType(t)}
                            className={`flex-1 flex items-center justify-center gap-1.5 py-3 rounded-[14px] border-2 text-[13px] font-bold transition-all active:scale-95 ${
                              orderType === t ? "border-[var(--primary)] bg-[var(--primary-soft)]" : "border-divider bg-surface text-text-secondary"
                            }`}
                            style={orderType === t ? { borderColor: theme.primary, background: theme.soft, color: theme.dark } : undefined}>
                            {t === "Ambil Sendiri" ? "🏪" : "🛵"} {t}
                          </button>
                        ))}
                      </div>

                      {/* CABANG (wajib pilih bila toko punya cabang) */}
                      {branches.length > 0 && (
                        <>
                          <p className="text-[11px] font-bold text-text-secondary tracking-[.5px]">PILIH CABANG</p>
                          <div className="grid grid-cols-2 gap-2">
                            {branches.map((b) => (
                              <button key={b.id} onClick={() => setBranch(b.name)}
                                className={`flex items-center gap-1.5 px-3 py-3 rounded-[14px] border-2 text-[13px] font-bold transition-all active:scale-95 ${
                                  branch === b.name ? "border-[var(--primary)] bg-[var(--primary-soft)]" : "border-divider bg-surface text-text-secondary"
                                }`}
                                style={branch === b.name ? { borderColor: theme.primary, background: theme.soft, color: theme.dark } : undefined}>
                                📍 {b.name}
                              </button>
                            ))}
                          </div>
                        </>
                      )}

                      {/* JAM: pickup options (ambil) / opsional (delivery) */}
                      {orderType !== "Delivery" && (
                        <>
                          <p className="text-[11px] font-bold text-text-secondary tracking-[.5px]">JAM DIAMBIL</p>
                          <div className="flex flex-wrap gap-2">
                            {pickupOptions.map((t) => (
                              <button key={t} onClick={() => setPickupTime(t)}
                                className={`px-3.5 py-2 rounded-[10px] border text-[12px] font-bold transition-all ${
                                  pickupTime === t ? "text-white" : "border-divider bg-surface text-text-secondary"
                                }`}
                                style={pickupTime === t ? { background: theme.primary } : undefined}>
                                {t}
                              </button>
                            ))}
                          </div>
                        </>
                      )}

                      {/* METODE PEMBAYARAN — dinamis dari payment_methods */}
                      <p className="text-[11px] font-bold text-text-secondary tracking-[.5px]">METODE PEMBAYARAN</p>
                      <div className="flex gap-2">
                        {payMethods.map((m) => (
                          <button key={m.name} onClick={() => setPayment(m)}
                            className={`flex-1 flex items-center justify-center gap-1.5 py-3 rounded-[14px] border-2 text-[13px] font-bold transition-all active:scale-95 ${
                              payment?.name === m.name ? "border-[var(--primary)] bg-[var(--primary-soft)]" : "border-divider bg-surface text-text-secondary"
                            }`}
                            style={payment?.name === m.name ? { borderColor: theme.primary, background: theme.soft, color: theme.dark } : undefined}>
                            {m.name}
                          </button>
                        ))}
                      </div>
                      {(payment?.details || payment?.qr) && payment?.name.toLowerCase() !== "tunai" && (
                        <div className="bg-input-fill border border-divider rounded-[10px] px-3 py-2.5">
                          <p className="text-[11px] font-bold text-text-secondary mb-1">INSTRUKSI BAYAR — {payment.name.toUpperCase()}</p>
                          {payment.details && (
                            <div className="mt-1 flex items-start justify-between gap-2 bg-surface/80 p-2 rounded-lg border border-divider">
                              <p className="text-[12px] text-text-secondary whitespace-pre-line flex-1 font-medium">{payment.details}</p>
                              <button
                                type="button"
                                onClick={() => {
                                  if (navigator?.clipboard?.writeText) {
                                    navigator.clipboard.writeText(payment.details!);
                                    setCopiedBank(true);
                                    setTimeout(() => setCopiedBank(false), 2000);
                                  }
                                }}
                                className="px-2.5 py-1 text-[11px] font-semibold rounded-md border border-divider bg-surface hover:bg-input-fill active:scale-95 text-text-primary transition-all flex-shrink-0"
                              >
                                {copiedBank ? "Tersalin ✓" : "Salin"}
                              </button>
                            </div>
                          )}
                          {payment.qr && (
                            <div className="mt-2 text-center">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={payment.qr} alt="QRIS" className="w-36 h-36 object-contain mx-auto rounded-lg border border-divider bg-white p-1 shadow-sm" />
                              <p className="text-[10px] text-text-tertiary mt-1">Pindai / screenshot QRIS untuk membayar</p>
                            </div>
                          )}
                          {payment.handling_fee ? <p className="text-[11px] text-text-tertiary mt-1">Biaya admin {formatRupiah(payment.handling_fee)}</p> : null}
                        </div>
                      )}
                      {payment?.name && payment.name.toLowerCase() !== "tunai" && (
                        <p className="text-[11px] text-warning font-semibold">
                          ⚠️ Pesanan menunggu verifikasi pembayaran — kirim bukti via WhatsApp ke toko setelah pesan.
                        </p>
                      )}

                      {/* POIN MEMBER */}
                      {customer && customer.points > 0 && pointsWorth >= minRedeem && cartTotal > 0 && (
                        <div className="bg-input-fill border border-divider rounded-[10px] px-3 py-2.5">
                          <label className="flex items-center justify-between cursor-pointer">
                            <div>
                              <p className="text-[12px] font-bold text-text-secondary">Pakai Poin ({redeemable} poin)</p>
                              <p className="text-[11px] text-text-tertiary">Tukar {formatRupiah(pointsDiscount)} dari pesanan ini</p>
                            </div>
                            <input type="checkbox" checked={usePoints} onChange={(e) => {
                              setUsePoints(e.target.checked);
                              if (redeemable <= 0) { setPointsError(`Min. tukar ${minRedeem} poin`); setUsePoints(false); }
                              else setPointsError("");
                            }} className="w-5 h-5 accent-[var(--primary)]" />
                          </label>
                          {pointsError && <p className="text-[11px] text-error mt-1">{pointsError}</p>}
                        </div>
                      )}

                      {/* KUPON ONLINE */}
                      {promos.length > 0 && (
                        <div className="bg-input-fill border border-divider rounded-[10px] px-3 py-2.5">
                          <p className="text-[11px] font-bold text-text-secondary mb-1.5">KUPON / PROMO</p>
                          <div className="flex gap-2">
                            <input value={promoCode} onChange={(e) => applyPromo(e.target.value)}
                              placeholder="Masukkan kode promo"
                              className="flex-1 px-3 h-10 rounded-[10px] border border-divider text-sm text-text-primary outline-none bg-surface focus:border-[var(--primary)] transition-colors" />
                          </div>
                          {promo && <p className="text-[11px] text-success font-semibold mt-1.5">✓ {promo.title || promo.code} — hemat {formatRupiah(promoDiscount)}</p>}
                          {promoErr && <p className="text-[11px] text-error mt-1.5">{promoErr}</p>}
                        </div>
                      )}

                      {/* Catatan */}
                      <p className="text-[11px] font-bold text-text-secondary tracking-[.5px]">CATATAN (OPSIONAL)</p>
                      <textarea value={notes} onChange={(e) => setNotes(e.target.value)}
                        placeholder="Catatan untuk toko..."
                        rows={2}
                        className="w-full px-3 py-2.5 rounded-[10px] border border-divider text-sm text-text-primary outline-none bg-input-fill focus:border-[var(--primary)] transition-colors" />

                      <div className="flex gap-3 pt-2">
                        <button onClick={() => setCheckoutView(false)} className="flex-1 border-[1.5px] border-divider rounded-[14px] py-3.5 text-[15px] font-semibold text-text-secondary active:bg-background transition-colors">
                          Kembali
                        </button>
                        <button onClick={handleSubmit} disabled={submitting} className="flex-1 text-white rounded-[14px] py-3.5 text-[15px] font-bold active:opacity-90 active:scale-[0.98] transition-all disabled:opacity-50"
                          style={{ background: `linear-gradient(135deg, ${theme.primary}, ${theme.dark})` }}>
                          {submitting ? "Mengirim..." : `Bayar ${formatRupiah(grandTotal)}`}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ═══════ PRODUCT DETAIL MODAL ═══════ */}
      {detailProduct && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm animate-fade-in"
            onClick={() => setDetailProduct(null)}
          />
          <div className="fixed inset-x-0 bottom-0 z-50 max-w-[480px] mx-auto animate-slide-up">
            <div className="bg-surface rounded-t-2xl max-h-[85dvh] flex flex-col shadow-2xl border-t border-divider overflow-hidden">
              {/* Handle & Close */}
              <div className="relative pt-3 pb-2 px-4 flex items-center justify-between border-b border-divider">
                <div className="w-8" />
                <div className="w-10 h-1 rounded-full bg-divider" />
                <button
                  type="button"
                  onClick={() => setDetailProduct(null)}
                  className="w-8 h-8 rounded-full bg-input-fill flex items-center justify-center text-text-secondary active:scale-90 transition-all cursor-pointer"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6L6 18M6 6l12 12"/></svg>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {/* Large Product Image */}
                <div className="relative aspect-video rounded-xl overflow-hidden bg-input-fill border border-divider flex items-center justify-center">
                  {detailProduct.image_url ? (
                    <img
                      src={detailProduct.image_url}
                      alt={detailProduct.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center"
                      style={{ background: `linear-gradient(135deg, ${theme.primary}, ${theme.dark})` }}
                    >
                      <span className="text-4xl font-extrabold text-white tracking-widest select-none">
                        {detailProduct.name.substring(0, 2).toUpperCase()}
                      </span>
                    </div>
                  )}
                  {/* Stock pill */}
                  <span
                    className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full text-xs font-bold shadow-sm"
                    style={{
                      background: detailProduct.stock <= 0 ? "#FEE2E2" : detailProduct.stock <= 5 ? "#FEF3C7" : "rgba(255,255,255,.95)",
                      color: detailProduct.stock <= 0 ? "#DC2626" : detailProduct.stock <= 5 ? "#D97706" : "var(--primary)",
                    }}
                  >
                    {detailProduct.stock <= 0 ? "Stok Habis" : `Sisa ${detailProduct.stock}`}
                  </span>
                </div>

                {/* Name & Category */}
                <div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-input-fill text-text-tertiary">
                    {detailProduct.category}
                  </span>
                  <h2 className="text-lg font-bold text-text-primary mt-1 leading-snug">
                    {detailProduct.name}
                  </h2>
                </div>

                {/* Price & Discount */}
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="text-xl font-extrabold" style={{ color: theme.primary }}>
                    {formatRupiah(detailProduct.price)}
                  </span>
                  {detailProduct.original_price != null && detailProduct.original_price > detailProduct.price && (
                    <span className="text-sm font-semibold line-through text-text-tertiary">
                      {formatRupiah(detailProduct.original_price)}
                    </span>
                  )}
                </div>

                {/* Description */}
                {detailProduct.description ? (
                  <div className="pt-2 border-t border-divider">
                    <p className="text-xs font-bold text-text-secondary uppercase tracking-wider mb-1">Deskripsi</p>
                    <p className="text-sm text-text-secondary whitespace-pre-line leading-relaxed">
                      {detailProduct.description}
                    </p>
                  </div>
                ) : null}

                {/* Item note for cart */}
                <div className="pt-2 border-t border-divider">
                  <p className="text-xs font-bold text-text-secondary uppercase tracking-wider mb-1">Catatan Tambahan (Opsional)</p>
                  <input
                    type="text"
                    placeholder="Contoh: pedas sedang, pisahkan saus..."
                    value={detailNote}
                    onChange={(e) => setDetailNote(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-divider text-sm text-text-primary outline-none bg-input-fill focus:border-[var(--primary)] transition-colors"
                  />
                </div>
              </div>

              {/* Bottom action bar */}
              <div className="p-4 border-t border-divider bg-background flex items-center gap-3">
                {/* Qty Selector */}
                <div className="flex items-center h-11 border border-divider rounded-[12px] bg-surface flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                    disabled={detailQty <= 1 || detailProduct.stock <= 0}
                    className="w-10 h-11 flex items-center justify-center text-text-secondary disabled:opacity-30 cursor-pointer"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14"/></svg>
                  </button>
                  <span className="w-8 text-center text-sm font-extrabold text-text-primary">
                    {detailQty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetailQty((q) => Math.min(detailProduct.stock, q + 1))}
                    disabled={detailQty >= detailProduct.stock || detailProduct.stock <= 0}
                    className="w-10 h-11 flex items-center justify-center text-text-secondary disabled:opacity-30 cursor-pointer"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14"/></svg>
                  </button>
                </div>

                {/* Add to cart button */}
                <button
                  type="button"
                  disabled={detailProduct.stock <= 0}
                  onClick={() => {
                    addToCart(detailProduct, detailQty, detailNote.trim() || undefined);
                    setDetailProduct(null);
                  }}
                  className="flex-1 h-11 rounded-[12px] text-white font-bold text-sm flex items-center justify-center gap-2 active:opacity-90 active:scale-[0.98] transition-all disabled:opacity-40 cursor-pointer"
                  style={{ background: `linear-gradient(135deg, ${theme.primary}, ${theme.dark})` }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14"/></svg>
                  {detailProduct.stock <= 0
                    ? "Stok Habis"
                    : `+ Keranjang (${formatRupiah(detailProduct.price * detailQty)})`}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
