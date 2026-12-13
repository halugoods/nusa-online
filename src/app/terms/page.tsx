import Link from "next/link";

export const metadata = {
  title: "Syarat & Ketentuan — NUSA Kasir",
};

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-slate-50 py-12 px-4">
      <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-sm space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">
              NUSA Kasir · Cara Cerdas Kelola Usaha
            </p>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-1">
              Syarat &amp; Ketentuan Layanan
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
            Dengan mengunduh, mengaktifkan, dan menggunakan aplikasi <strong>NUSA Kasir</strong>{" "}
            (edisi Pro maupun Lite), Anda menyetujui ketentuan penggunaan berikut:
          </p>
          <h2 className="text-base font-bold text-slate-900 pt-2">1. Lisensi Penggunaan</h2>
          <p>
            Setiap lisensi aktif berlaku untuk satu akun pemilik usaha (dapat digunakan pada
            perangkat kasir &amp; pemilik di bawah akun Google yang sama untuk edisi Pro, atau
            aktivasi perangkat pada edisi Lite). Pembelian lisensi tidak dapat dipindahtangankan
            secara komersial tanpa persetujuan resmi tim NUSA.
          </p>
          <h2 className="text-base font-bold text-slate-900 pt-2">2. Kepemilikan Data Usaha</h2>
          <p>
            Seluruh data produk, transaksi, pelanggan, dan laporan keuangan adalah milik penuh
            pemilik usaha. NUSA Kasir bekerja lokal terlebih dahulu sehingga usaha tetap berjalan
            lancar tanpa ketergantungan internet.
          </p>
          <h2 className="text-base font-bold text-slate-900 pt-2">3. Fitur Cloud &amp; Pembayaran Pihak Ketiga</h2>
          <p>
            Fitur sinkronisasi perangkat, cadangan cloud, toko online, dan integrasi notifikasi QRIS
            mengikuti ketersediaan koneksi internet dan layanan pihak ketiga terkait. Pemilik usaha
            bertanggung jawab menjaga kerahasiaan akun serta PIN kasir masing-masing.
          </p>
          <h2 className="text-base font-bold text-slate-900 pt-2">4. Bantuan &amp; Kontak Resmi</h2>
          <p>
            Jika membutuhkan bantuan teknis atau pertanyaan seputar lisensi, hubungi kami melalui
            WhatsApp resmi <strong>0897-6280-303</strong> atau email{" "}
            <a href="mailto:halugoods.indonesia@gmail.com" className="text-emerald-700 font-semibold underline">
              halugoods.indonesia@gmail.com
            </a>.
          </p>
        </section>
      </div>
    </main>
  );
}
