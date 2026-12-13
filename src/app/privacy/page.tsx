import Link from "next/link";

export const metadata = {
  title: "Kebijakan Privasi — NUSA Kasir",
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-slate-50 py-12 px-4">
      <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-sm space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">
              NUSA Kasir · Cara Cerdas Kelola Usaha
            </p>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-1">
              Kebijakan Privasi
            </h1>
          </div>
          <Link
            href="/"
            className="px-4 py-2 rounded-full text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            Beranda
          </Link>
        </div>

        <section className="space-y-4 text-sm text-slate-600 leading-relaxed">
          <p>
            Privasi dan keamanan data dagangan Anda adalah prioritas utama di{" "}
            <strong>NUSA Kasir</strong>. Dokumen ini menjelaskan bagaimana data Anda dikelola.
          </p>
          <h2 className="text-base font-bold text-slate-900 pt-2">1. Penyimpanan Lokal &amp; Enkripsi Cadangan</h2>
          <p>
            Seluruh transaksi dan katalog disimpan langsung di memori perangkat Anda. Pada edisi
            Pro, berkas cadangan yang diunggah ke cloud dienkripsi penuh menggunakan standar{" "}
            <strong>AES-256-GCM</strong> sehingga tidak dapat dibaca oleh pihak luar.
          </p>
          <h2 className="text-base font-bold text-slate-900 pt-2">2. Data yang Dikumpulkan</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Identitas akun Google / email aktivasi untuk verifikasi lisensi &amp; sinkronisasi perangkat toko Anda.</li>
            <li>Data toko online yang secara sadar Anda aktifkan untuk ditampilkan kepada pembeli di katalog online.</li>
            <li>Kami <strong>tidak pernah menjual</strong> atau membagikan data transaksi, daftar pelanggan, maupun laporan keuangan toko Anda kepada pihak ketiga mana pun.</li>
          </ul>
          <h2 className="text-base font-bold text-slate-900 pt-2">3. Izin Perangkat</h2>
          <p>
            Izin kamera (scan barcode &amp; foto produk), Bluetooth (printer thermal), lokasi (izin
            pemindaian Bluetooth Android), dan notifikasi hanya dipakai untuk fungsi operasional
            kasir di perangkat Anda.
          </p>
          <h2 className="text-base font-bold text-slate-900 pt-2">4. Permintaan Hapus Data &amp; Kontak</h2>
          <p>
            Anda dapat meminta penghapusan cadangan cloud kapan saja melalui WhatsApp resmi{" "}
            <strong>0897-6280-303</strong> atau{" "}
            <a href="mailto:halugoods.indonesia@gmail.com" className="text-emerald-700 font-semibold underline">
              halugoods.indonesia@gmail.com
            </a>.
          </p>
        </section>
      </div>
    </main>
  );
}
