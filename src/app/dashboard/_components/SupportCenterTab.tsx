"use client";

import { useState } from "react";

const FAQ = [
  {
    q: "Lisensi expired / tidak bisa masuk",
    a: "Perpanjang atau aktifkan ulang dari tab Lisensi di Admin Panel ini, lalu kabari pelanggan bahwa akses sudah aktif kembali.",
  },
  {
    q: "Data atau foto belum muncul setelah ganti HP",
    a: "Jalankan perbaikan jarak jauh dari tab Diagnostic & Repair (Fix dari Belakang), jangan minta pelanggan utak-atik file.",
  },
  {
    q: "Transaksi belum muncul di HP Owner",
    a: "Cek status sinkronisasi di tab Diagnostic & Repair. Pastikan kedua HP tersambung internet.",
  },
  {
    q: "Printer Bluetooth belum tersambung",
    a: "Pastikan printer sudah paired di pengaturan Bluetooth Android. Di v2.3.1+176 ke atas, aplikasi otomatis menyambungkan printer Plug & Play.",
  },
];

// SOP Layanan "Fix dari Belakang": pelanggan TIDAK pernah disuruh utak-atik dashboard atau file teknis!
const WA_TEMPLATES = [
  {
    label: "Lisensi Aktif / Diperpanjang",
    text: "Halo Kak {nama}, lisensi NUSA Kasir Kakak sudah kami aktifkan kembali dari sistem ya. Silakan buka aplikasinya dan langsung dipakai berjualan. Kalau ada kendala balas chat ini ya 🙏",
  },
  {
    label: "Perbaikan Data Selesai",
    text: "Halo Kak {nama}, data dan sinkronisasi toko Kakak sudah kami bereskan dari pusat ya. Silakan tutup lalu buka ulang aplikasinya, datanya otomatis muncul lengkap 🙏",
  },
  {
    label: "Reminder Perpanjangan",
    text: "Halo Kak {nama}, masa aktif NUSA Kasir Kakak akan segera berakhir. Kalau mau perpanjang supaya pencatatan toko tetap lancar, bisa langsung lewat {link} atau balas chat ini ya 😊",
  },
  {
    label: "Bantuan Printer Bluetooth",
    text: "Halo Kak {nama}, untuk printer Bluetooth-nya pastikan printernya sudah menyala dan tersambung di menu Bluetooth HP ya. Setelah itu buka NUSA Kasir, printer akan tersambung otomatis. Kabari kami kalau masih butuh dibantu 🙏",
  },
];

function normalizeWaIndonesia(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

export default function SupportCenterTab() {
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<number>(0);
  const [customerName, setCustomerName] = useState("");
  const [waNumber, setWaNumber] = useState("");
  const [copied, setCopied] = useState(false);

  const previewText = WA_TEMPLATES[selectedTemplate].text
    .replace("{nama}", customerName.trim() || "Kak")
    .replace("{link}", "https://nusa-online.vercel.app/pay");

  const generateWA = () => {
    const phone = normalizeWaIndonesia(waNumber);
    if (!phone) return;
    window.open(
      `https://wa.me/${phone}?text=${encodeURIComponent(previewText)}`,
      "_blank",
    );
  };

  const copyTemplate = () => {
    navigator.clipboard.writeText(previewText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900">Support Center</h2>
        <p className="text-xs text-gray-500 mt-0.5">
          Panduan internal tim &amp; template balasan WA pelanggan (prinsip Fix dari Belakang).
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 p-5">
        <h3 className="font-bold text-sm text-gray-900 mb-3">
          Panduan Penanganan Cepat (Internal Admin)
        </h3>
        <div className="divide-y divide-gray-100">
          {FAQ.map((item, i) => (
            <div key={i} className="py-2.5">
              <button
                onClick={() => setExpandedFaq(expandedFaq === i ? null : i)}
                className="w-full text-left text-sm font-semibold text-gray-800 flex justify-between items-center"
              >
                <span>{item.q}</span>
                <span className="text-gray-400">{expandedFaq === i ? "−" : "+"}</span>
              </button>
              {expandedFaq === i && (
                <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">{item.a}</p>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
        <h3 className="font-bold text-sm text-gray-900">Template Pesan WA Pelanggan</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Nama Pelanggan
            </label>
            <input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Contoh: Pak Budi"
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Nomor WhatsApp (08xx / 62xx)
            </label>
            <input
              value={waNumber}
              onChange={(e) => setWaNumber(e.target.value)}
              placeholder="081234567890"
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {WA_TEMPLATES.map((t, i) => (
            <button
              key={t.label}
              onClick={() => setSelectedTemplate(i)}
              className={`px-3.5 py-2.5 text-xs font-semibold rounded-xl border text-left transition ${
                selectedTemplate === i
                  ? "bg-primary/10 border-primary text-primary"
                  : "border-gray-200 text-gray-700 hover:bg-gray-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-3.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-700 whitespace-pre-wrap leading-relaxed">
          {previewText}
        </div>

        <div className="flex gap-2">
          <button
            onClick={generateWA}
            disabled={!waNumber.trim()}
            className="px-4 py-2 bg-emerald-600 text-white text-xs font-bold rounded-full hover:bg-emerald-700 disabled:opacity-50"
          >
            Buka WhatsApp
          </button>
          <button
            onClick={copyTemplate}
            className="px-4 py-2 bg-gray-100 text-gray-800 text-xs font-bold rounded-full hover:bg-gray-200"
          >
            {copied ? "Tersalin!" : "Salin Teks"}
          </button>
        </div>
      </div>
    </div>
  );
}
