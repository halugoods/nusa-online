"use client";

import jsQR from "jsqr";

export const NUSA_QRIS_WORKER = "https://nusa-qris.nusabyhalugoods.workers.dev";

export interface DecodedQrisInfo {
  raw: string;
  merchantName: string;
  merchantCity: string;
  crcValid: boolean;
}

export interface ShopeeOutlet {
  storeId: string;
  storeName: string;
}

export interface ShopeeStatusInfo {
  storeKey: string;
  sessionStatus: "unconfigured" | "connected" | "expired";
  storeName?: string;
  selectedStoreId?: string;
  stores?: ShopeeOutlet[];
  circuitOpen?: boolean;
  circuitReason?: string;
  hasStaticQris?: boolean;
}

function crc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Parse EMVCo TLV top-level tags (59 = Merchant Name, 60 = City, 63 = CRC16). */
export function parseEmvQris(raw: string): DecodedQrisInfo {
  const clean = raw.trim();
  let merchantName = "";
  let merchantCity = "";
  let i = 0;
  while (i + 4 <= clean.length) {
    const tag = clean.slice(i, i + 2);
    const len = parseInt(clean.slice(i + 2, i + 4), 10);
    if (!Number.isFinite(len) || len < 0 || i + 4 + len > clean.length) break;
    const val = clean.slice(i + 4, i + 4 + len);
    if (tag === "59") merchantName = val.trim();
    if (tag === "60") merchantCity = val.trim();
    i += 4 + len;
  }

  let crcValid = false;
  const crcIdx = clean.lastIndexOf("6304");
  if (crcIdx !== -1 && crcIdx + 8 === clean.length) {
    const payload = clean.slice(0, crcIdx + 4);
    const actual = clean.slice(crcIdx + 4).toUpperCase();
    crcValid = crc16Ccitt(payload) === actual;
  }

  return { raw: clean, merchantName, merchantCity, crcValid };
}

/** Decode QRIS string from uploaded/pasted image file 100% client-side. */
export async function decodeQrisFromImageFile(file: File): Promise<DecodedQrisInfo> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Gagal membaca berkas gambar"));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Berkas bukan gambar yang valid"));
    el.src = dataUrl;
  });

  // 1. Coba native BarcodeDetector (sangat akurat di Chrome/Edge)
  try {
    const BD = (window as any).BarcodeDetector;
    if (typeof BD === "function") {
      const detector = new BD({ formats: ["qr_code"] });
      const codes = await detector.detect(img);
      const hit = codes?.find((c: any) => String(c.rawValue || "").startsWith("000201"));
      if (hit?.rawValue) {
        return parseEmvQris(String(hit.rawValue));
      }
    }
  } catch {
    // Fallback ke jsQR canvas
  }

  // 2. Canvas + jsQR (coba skala asli lalu downscale jika resolusi foto HP sangat besar)
  const tryScales = [1200, 800, 1800];
  for (const maxDim of tryScales) {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) continue;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const imageData = ctx.getImageData(0, 0, w, h);
    const decoded = jsQR(imageData.data, w, h, { inversionAttempts: "attemptBoth" });
    if (decoded?.data) {
      const info = parseEmvQris(decoded.data);
      if (!info.raw.startsWith("000201")) {
        throw new Error("QR terdeteksi, namun bukan format QRIS resmi (harus diawali 000201).");
      }
      return info;
    }
  }

  throw new Error(
    "Kode QRIS tidak terbaca dari gambar. Pastikan foto jelas, tidak buram, dan kotak QR terlihat utuh.",
  );
}

// ─── Shopee Partner Session API (`nusa-qris` Cloudflare Worker) ───────────

async function qrisRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${NUSA_QRIS_WORKER}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || `HTTP ${res.status}`);
  }
  return data as T;
}

export async function fetchShopeeStatus(storeKey: string, probe = true): Promise<ShopeeStatusInfo> {
  const q = new URLSearchParams({ storeKey, ...(probe ? { probe: "1" } : {}) });
  return qrisRequest<ShopeeStatusInfo>(`/api/qris/auth/status?${q.toString()}`);
}

export async function requestShopeeOtp(storeKey: string, phone: string, password?: string) {
  return qrisRequest<{
    success: boolean;
    phoneNumber: string;
    channelName?: string;
  }>("/api/qris/auth/request-otp", {
    method: "POST",
    body: JSON.stringify({
      storeKey,
      phone: phone.trim(),
      ...(password?.trim() ? { password: password.trim() } : {}),
    }),
  });
}

export async function verifyShopeeOtp(storeKey: string, otp: string) {
  return qrisRequest<{
    success: boolean;
    status: "complete" | "merchant-selection-required";
    merchantName?: string;
    stores?: ShopeeOutlet[];
    merchants?: { id: string; name: string }[];
  }>("/api/qris/auth/verify-otp", {
    method: "POST",
    body: JSON.stringify({ storeKey, otp: otp.trim() }),
  });
}

export async function completeShopeeMerchantLogin(storeKey: string, merchantId: string) {
  return qrisRequest<{
    success: boolean;
    status: string;
    merchantName?: string;
    stores?: ShopeeOutlet[];
  }>("/api/qris/auth/complete-login", {
    method: "POST",
    body: JSON.stringify({ storeKey, merchantId }),
  });
}

export async function importShopeeSessionCookies(
  storeKey: string,
  partnerCookies: string,
  payCookies = "",
) {
  return qrisRequest<{
    success: boolean;
    merchantName?: string;
    storeName?: string;
    stores?: ShopeeOutlet[];
  }>("/api/qris/auth/import-session", {
    method: "POST",
    body: JSON.stringify({
      storeKey,
      partnerCookies: partnerCookies.trim(),
      payCookies: payCookies.trim(),
    }),
  });
}

export async function configureShopeeStore(
  storeKey: string,
  payload: { staticQris?: string; storeName?: string; selectedStoreId?: string },
) {
  return qrisRequest<{ success: boolean }>("/api/qris/auth/configure", {
    method: "POST",
    body: JSON.stringify({ storeKey, ...payload }),
  });
}
