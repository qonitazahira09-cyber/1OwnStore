//statusPembayaran
"use client";

import { useCallback, useEffect, useState } from "react";
import Script from "next/script";
import Sprofile from "@/components/Sprofile";
import styles from "./statusPem.module.css";
import { Link, useRouter } from "@/i18n/routing";

declare global {
  interface Window {
    snap: any;
  }
}

type Pesanan = {
  order_id: string;
  status: "menunggu" | "dibayar" | "gagal" | "kadaluarsa" | "dibatalkan";
  total: number;
  created_at: string;
  paid_at: string | null;
  metode_bayar: string | null;
  items: { nama: string; varian: string; ukuran: string; jumlah: number }[];
};

const BATAS_MS = 24 * 60 * 60 * 1000;
const rupiah = (n: number) => "Rp " + n.toLocaleString("id-ID");
const tgl = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
const jam = (iso: string) =>
  new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

function sisaTeks(ms: number) {
  const m = Math.floor(ms / 60000);
  return `${Math.floor(m / 60)} Jam ${m % 60} Menit Lagi`;
}

function ringkas(p: Pesanan) {
  return p.items
    .map((i) => {
      const opsi = [i.varian, i.ukuran].filter(Boolean).join(", ");
      return `${i.nama}${opsi ? ` (${opsi})` : ""} x${i.jumlah}`;
    })
    .join(", ");
}

export default function StatusPembayaranPage() {
  const router = useRouter();
  const [list, setList] = useState<Pesanan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const muat = useCallback(async () => {
    try {
      const res = await fetch("/api/pesanan/saya", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/masuk");
        return;
      }
      if (!res.ok) throw new Error();
      const json = await res.json();
      setList(json.pesanan ?? []);
      setError("");
    } catch {
      setError("Gagal memuat tagihan. Coba muat ulang halaman.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    muat();
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, [muat]);

  async function sinkron(orderId: string) {
    await fetch("/api/pesanan/sinkron", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId }),
    }).catch(() => {});
    await muat();
    window.dispatchEvent(new Event("cart-updated"));
  }

  async function periksa(orderId: string) {
    setBusy(orderId);
    await sinkron(orderId);
    setBusy(null);
  }

  async function batalkan(orderId: string) {
  if (busy) return;
  if (!confirm("Batalkan tagihan ini? Pesanan tidak bisa dibayar lagi.")) return;
  setBusy(orderId);
  try {
    const res = await fetch("/api/pesanan/batal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      alert(j.message || "Gagal membatalkan");
    }
    await muat();
  } finally {
    setBusy(null);
  }
}

  async function bayar(orderId: string) {
    if (busy) return;
    setBusy(orderId);
    try {
      const res = await fetch(`/api/pesanan/token?order=${encodeURIComponent(orderId)}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        router.push("/masuk");
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        alert(json.message || "Gagal membuka pembayaran");
        return;
      }
      if (!window.snap) {
        alert("Midtrans SDK belum siap, coba refresh halaman.");
        return;
      }
      window.snap.pay(json.token, {
        onSuccess: () => sinkron(orderId),
        onPending: () => sinkron(orderId),
        onError: () => alert("Pembayaran gagal! ❌"),
        onClose: () => {},
      });
    } catch {
      alert("Koneksi bermasalah, coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  const menunggu = list.filter((p) => p.status === "menunggu");
  const lunas = list.filter((p) => p.status === "dibayar");

  return (
    <>
      <Script
        src="https://app.sandbox.midtrans.com/snap/snap.js"
        data-client-key={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY}
        strategy="lazyOnload"
      />

      <main className={styles.wrapper}>
        <Sprofile />

        <section className={styles.content}>
          <div className={styles.headTop}>
            <div>
              <h1 className={styles.title}>Status Pembayaran &amp; Tagihan</h1>
              <p className={styles.desc}>Periksa tagihan aktif pesanan Anda dan lihat pembayaran yang sudah lunas.</p>
            </div>
            {menunggu.length > 0 && (
              <span className={styles.waitingBadge}>
                <span className={styles.waitingDot} />
                {menunggu.length} Menunggu Pembayaran
              </span>
            )}
          </div>

          {loading && <p className={styles.subtleText}>Memuat tagihan...</p>}
          {!loading && error && <p className={styles.subtleText}>{error}</p>}

          {!loading && !error && menunggu.length === 0 && (
            <div className={styles.card}>
              <p className={styles.productName}>Tidak ada tagihan aktif.</p>
              <p className={styles.subtleText}>Semua pesananmu sudah dibayar atau belum ada pesanan.</p>
              <Link href="/katalog">Mulai belanja →</Link>
            </div>
          )}

          {menunggu.map((o) => {
            const sisa = new Date(o.created_at).getTime() + BATAS_MS - now;
            const habis = sisa <= 0;
            return (
              <div className={styles.card} key={o.order_id}>
                <div className={styles.invoiceHead}>
                  <div className={styles.invoiceLeft}>
                    <span className={styles.invoiceIcon}>🧾</span>
                    <div>
                      <p className={styles.invoiceTitle}>Invoice {o.order_id}</p>
                      <p className={styles.subtleText}>
                        Dibuat: {tgl(o.created_at)} • {jam(o.created_at)} WIB
                      </p>
                    </div>
                  </div>
                  <span className={styles.countdownBadge}>
                    {habis ? "⏱ Batas waktu sudah lewat" : `⏱ Batas Waktu: ${sisaTeks(sisa)}`}
                  </span>
                </div>

                <hr className={styles.divider} />

                <div className={styles.summaryRow}>
                  <div>
                    <p className={styles.sectionLabel}>RINGKASAN PESANAN</p>
                    <p className={styles.subtleText}>{ringkas(o)}</p>
                  </div>
                  <div className={styles.summaryRight}>
                    <p className={styles.label}>TOTAL TAGIHAN</p>
                    <p className={styles.price}>{rupiah(o.total)}</p>
                  </div>
                </div>

                <div className={styles.infoBox}>
                  ℹ️ Pilih metode pembayaran (QRIS, Virtual Account, kartu, dll.) di jendela pembayaran. Status
                  diverifikasi otomatis. Kalau sudah membayar tapi status belum berubah, tekan &quot;Periksa Status&quot;.
                </div>

                <div className={styles.actionRow}>
                  <button className={styles.btnOutline} disabled={busy === o.order_id} onClick={() => batalkan(o.order_id)}>
                    ✖ Batalkan
                  </button>
                  <button className={styles.btnOutline} disabled={busy === o.order_id} onClick={() => periksa(o.order_id)}>
                    🔄 Periksa Status
                  </button>
                  <button
                    className={styles.btnPrimary}
                    disabled={habis || busy === o.order_id}
                    onClick={() => bayar(o.order_id)}
                  >
                    {habis ? "Kedaluwarsa" : busy === o.order_id ? "Memproses..." : "🧾 Bayar Sekarang"}
                  </button>
                </div>
              </div>
            );
          })}

          <div className={styles.card}>
            <div className={styles.historyHead}>
              <h2 className={styles.historyTitle}>Riwayat Pembayaran Sebelumnya</h2>
              <span className={styles.subtleText}>Menampilkan pembayaran sukses</span>
            </div>

            {!loading && lunas.length === 0 && <p className={styles.subtleText}>Belum ada pembayaran yang berhasil.</p>}

            <ul className={styles.historyList}>
              {lunas.map((o) => (
                <li key={o.order_id} className={styles.historyItem}>
                  <span className={styles.checkIcon}>✓</span>
                  <div className={styles.historyInfo}>
                    <p className={styles.historyInvoice}>
                      {o.order_id} <span className={styles.tagSuccess}>Lunas</span>
                    </p>
                    <p className={styles.subtleText}>
                      {ringkas(o)} • {tgl(o.paid_at ?? o.created_at)}
                      {o.metode_bayar && ` • ${o.metode_bayar.replace(/_/g, " ").toUpperCase()}`}
                    </p>
                  </div>
                  <div className={styles.historyRight}>
                    <p className={styles.historyPrice}>{rupiah(o.total)}</p>
                    <Link href={`/berhasil?order=${encodeURIComponent(o.order_id)}`} className={styles.btnOutlineSmall}>
                      📄 Lihat Rincian
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
    </>
  );
}