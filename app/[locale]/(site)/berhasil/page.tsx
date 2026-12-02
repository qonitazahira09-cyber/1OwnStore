"use client";

import { useEffect, useState } from "react";
import { Link, useRouter } from "@/i18n/routing";
import "./berhasil.css";

type Pesanan = {
  order_id: string;
  status: "menunggu" | "dibayar" | "gagal" | "kadaluarsa" | "dibatalkan";
  subtotal: number;
  ongkir: number;
  biaya_garansi: number;
  potongan: number;
  kupon_kode: string | null;
  total: number;
  nama_penerima: string;
  telepon: string;
  alamat: string;
  catatan: string;
  metode_bayar: string | null;
  paid_at: string | null;
  pesanan_item: {
    nama: string;
    varian: string;
    ukuran: string;
    harga: number;
    jumlah: number;
    subtotal: number;
  }[];
};

type Tone = "ok" | "wait" | "fail";

const rupiah = (n?: number | null) => "Rp " + (n ?? 0).toLocaleString("id-ID");

const STATUS: Record<Pesanan["status"], { tone: Tone; judul: string; label: string }> = {
  dibayar: { tone: "ok", judul: "Pembayaran Berhasil!", label: "Lunas" },
  menunggu: { tone: "wait", judul: "Menunggu Pembayaran", label: "Menunggu" },
  gagal: { tone: "fail", judul: "Pembayaran Gagal", label: "Gagal" },
  kadaluarsa: { tone: "fail", judul: "Pembayaran Kedaluwarsa", label: "Kedaluwarsa" },
  dibatalkan: { tone: "fail", judul: "Pesanan Dibatalkan", label: "Dibatalkan" },
};

const tglWaktu = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

// jeda animasi bertahap per bagian
const delay = (i: number) => ({ "--d": `${i * 90}ms` } as React.CSSProperties);

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="copy-btn"
      onClick={() =>
        navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        })
      }
    >
      {copied ? "Tersalin ✓" : "Salin"}
    </button>
  );
}

function HeroIcon({ tone }: { tone: Tone }) {
  return (
    <div className={`hero-icon tone-${tone}`}>
      <svg width="40" height="40" viewBox="0 0 48 48" fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" stroke="currentColor">
        <circle className="draw draw-circle" cx="24" cy="24" r="21" />
        {tone === "ok" && <polyline className="draw draw-mark" points="15 25 21 31 33 18" />}
        {tone === "wait" && <polyline className="draw draw-mark" points="24 14 24 25 31 29" />}
        {tone === "fail" && (
          <>
            <line className="draw draw-mark" x1="17" y1="17" x2="31" y2="31" />
            <line className="draw draw-mark" x1="31" y1="17" x2="17" y2="31" />
          </>
        )}
      </svg>
    </div>
  );
}

export default function BerhasilPage() {
  const router = useRouter();
  const [pesanan, setPesanan] = useState<Pesanan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const orderId = new URLSearchParams(window.location.search).get("order") ?? "";
    if (!orderId) {
      setError("Nomor pesanan tidak ditemukan.");
      setLoading(false);
      return;
    }

    async function ambil(): Promise<Pesanan | null> {
      const res = await fetch(`/api/pesanan?order=${encodeURIComponent(orderId)}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        router.push("/masuk");
        return null;
      }
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.message || "Gagal memuat pesanan");
      }
      return res.json();
    }

    (async () => {
      try {
        let p = await ambil();
        if (!p) return;

        // Masih menunggu? Minta server bertanya ke Midtrans, lalu muat ulang sekali.
        if (p.status === "menunggu") {
          await fetch("/api/pesanan/sinkron", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId }),
          }).catch(() => {});
          p = (await ambil()) ?? p;
        }
        setPesanan(p);
        window.dispatchEvent(new Event("cart-updated"));
      } catch (e: any) {
        setError(e.message || "Gagal memuat pesanan");
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <main className="sukses-page">
        <div className="sukses-card">
          <p className="state-text">Memuat pesanan...</p>
        </div>
      </main>
    );
  }

  if (error || !pesanan) {
    return (
      <main className="sukses-page">
        <div className="sukses-card">
          <HeroIcon tone="fail" />
          <h1>Pesanan tidak ditemukan</h1>
          <p className="sukses-sub">{error}</p>
          <Link href="/" className="track-btn">Kembali ke beranda</Link>
        </div>
      </main>
    );
  }

  const st = STATUS[pesanan.status];
  const lunas = pesanan.status === "dibayar";
  const jumlahBarang = pesanan.pesanan_item.reduce((n, i) => n + i.jumlah, 0);

  return (
    <main className="sukses-page">
      <div className="sukses-card">
        {/* ===== Hero ===== */}
        <HeroIcon tone={st.tone} />
        <h1 className="fade" style={delay(3)}>{st.judul}</h1>
        <p className="sukses-sub fade" style={delay(4)}>
          {lunas ? (
            <>Terima kasih, <strong>{pesanan.nama_penerima}</strong>. Pesananmu segera kami proses.</>
          ) : pesanan.status === "menunggu" ? (
            <>Selesaikan pembayaran sesuai instruksi, lalu muat ulang halaman ini.</>
          ) : (
            <>Pesanan ini tidak dapat diproses. Silakan buat pesanan baru dari keranjang.</>
          )}
        </p>

        {/* ===== Nomor pesanan + status ===== */}
        <div className="info-card fade" style={delay(5)}>
          <div className="info-top">
            <div className="info-order">
              <small>No. Pesanan</small>
              <code>{pesanan.order_id}</code>
            </div>
            <CopyButton text={pesanan.order_id} />
          </div>

          <div className="info-grid">
            <div className="info-cell">
              <small>Status</small>
              <span className={`stat-badge tone-${st.tone}`}>
                <i className="stat-dot" />
                {st.label}
              </span>
            </div>
            <div className="info-cell">
              <small>Metode</small>
              <strong>{pesanan.metode_bayar ? pesanan.metode_bayar.replace(/_/g, " ").toUpperCase() : "-"}</strong>
            </div>
            <div className="info-cell">
              <small>Dibayar</small>
              <strong>{pesanan.paid_at ? tglWaktu(pesanan.paid_at) : "-"}</strong>
            </div>
          </div>
        </div>

        {/* ===== Ringkasan ===== */}
        <section className="block fade" style={delay(7)}>
          <h2 className="block-title">
            Ringkasan Pesanan <span className="count">{jumlahBarang} barang</span>
          </h2>

          <ul className="items">
            {pesanan.pesanan_item.map((it, idx) => (
              <li key={idx}>
                <span className="qty">{it.jumlah}×</span>
                <div className="item-info">
                  <strong>{it.nama}</strong>
                  <small>
                    {[it.varian, it.ukuran].filter(Boolean).join(" • ")}
                    {(it.varian || it.ukuran) && " · "}
                    {rupiah(it.harga)}
                  </small>
                </div>
                <span className="amount">{rupiah(it.subtotal)}</span>
              </li>
            ))}
          </ul>

          <dl className="sum">
            <div><dt>Subtotal</dt><dd>{rupiah(pesanan.subtotal)}</dd></div>
            <div><dt>Ongkos kirim</dt><dd>{rupiah(pesanan.ongkir)}</dd></div>
            {pesanan.biaya_garansi > 0 && (
              <div><dt>Garansi kesegaran</dt><dd>{rupiah(pesanan.biaya_garansi)}</dd></div>
            )}
            {pesanan.potongan > 0 && (
              <div className="minus">
                <dt>Kupon {pesanan.kupon_kode}</dt>
                <dd>- {rupiah(pesanan.potongan)}</dd>
              </div>
            )}
            <div className="grand">
              <dt>Total</dt>
              <dd>{rupiah(pesanan.total)}</dd>
            </div>
          </dl>
        </section>

        {/* ===== Alamat ===== */}
        <section className="block fade" style={delay(8)}>
          <h2 className="block-title">Dikirim ke</h2>
          <p className="addr-name">
            <strong>{pesanan.nama_penerima}</strong>
            {pesanan.telepon && <span>{pesanan.telepon}</span>}
          </p>
          <p className="addr-text">{pesanan.alamat || "-"}</p>
          {pesanan.catatan && <p className="addr-note">Catatan: {pesanan.catatan}</p>}
        </section>

        {/* ===== Aksi ===== */}
        <div className="track-wrap fade" style={delay(9)}>
          <Link href="/profile/pesanan" className="track-btn">Lihat Pesanan</Link>
        </div>
      </div>
    </main>
  );
}