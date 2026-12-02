//lacak/page.tsx
"use client";

import { useEffect, useState } from "react";
import Sprofile from "@/components/Sprofile";
import styles from "./lacak.module.css";
import { Link, useRouter } from "@/i18n/routing";

type Pesanan = {
  order_id: string;
  status: "menunggu" | "dibayar" | "gagal" | "kadaluarsa" | "dibatalkan";
  status_kirim: "diproses" | "diserahkan" | "dalam_perjalanan" | "diterima";
  kurir: string | null;
  resi: string | null;
  total: number;
  metode_bayar: string | null;
  nama_penerima: string;
  telepon: string;
  alamat: string;
  created_at: string;
  items: { nama: string; varian: string; ukuran: string; jumlah: number }[];
};

const WA_NUMBER = process.env.NEXT_PUBLIC_WA_NUMBER ?? ""; // contoh: 6281234567890

const rupiah = (n: number) => "Rp " + n.toLocaleString("id-ID");
const tanggal = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

const STEPS = [
  { title: "Pesanan Dikonfirmasi", subtitle: "Pembayaran diterima, pesanan dikemas" },
  { title: "Diserahkan ke Kurir", subtitle: "Paket sudah di tangan kurir" },
  { title: "Dalam Perjalanan", subtitle: "Menuju alamat tujuan" },
  { title: "Pesanan Diterima", subtitle: "Paket sampai di penerima" },
];

const KIRIM_LEVEL: Record<Pesanan["status_kirim"], number> = {
  diproses: 1,
  diserahkan: 2,
  dalam_perjalanan: 3,
  diterima: 4,
};

const STATUS_BAYAR_TEKS: Record<Pesanan["status"], string> = {
  menunggu: "Menunggu Pembayaran",
  dibayar: "Pembayaran Berhasil",
  gagal: "Pembayaran Gagal",
  kadaluarsa: "Pembayaran Kedaluwarsa",
  dibatalkan: "Pesanan Dibatalkan",
};

const BADGE_KIRIM: Record<Pesanan["status_kirim"], string> = {
  diproses: "Pesanan Sedang Dikemas",
  diserahkan: "Sudah Diserahkan ke Kurir",
  dalam_perjalanan: "Pesanan Dalam Pengiriman",
  diterima: "Pesanan Telah Diterima",
};

export default function LacakPesananPage() {
  const router = useRouter();
  const [list, setList] = useState<Pesanan[]>([]);
  const [pilih, setPilih] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/pesanan/saya?aktif=1", { cache: "no-store" });
        if (res.status === 401) {
          router.push("/masuk");
          return;
        }
        if (!res.ok) throw new Error();
        const json = await res.json();
        setList(json.pesanan ?? []);
      } catch {
        setError("Gagal memuat pesanan. Coba muat ulang halaman.");
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const p = list[pilih];
  const lunas = p?.status === "dibayar";
  const level = !p ? 0 : lunas ? KIRIM_LEVEL[p.status_kirim] : 0;

  function statusStep(no: number): "done" | "active" | "waiting" {
    if (level === 0) return "waiting";
    if (level === 4) return "done";
    if (no < level) return "done";
    if (no === level) return "active";
    return "waiting";
  }

  function salinResi() {
    if (!p?.resi) return;
    navigator.clipboard.writeText(p.resi).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  const waLink = p
    ? `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(`Halo, saya ingin menanyakan pesanan ${p.order_id}`)}`
    : "";

  return (
    <main className={styles.wrapper}>
      <Sprofile />

      <section className={styles.content}>
        {loading && <p>Memuat pesanan...</p>}
        {!loading && error && <p>{error}</p>}

        {!loading && !error && list.length === 0 && (
  <div>
    <h1 className={styles.title}>Tidak ada pesanan aktif</h1>
    <p className={styles.desc}>
      Pesanan yang sudah selesai ada di Riwayat Belanja.
    </p>
    <Link href="/profile/riwayatProfile">Lihat Riwayat Belanja →</Link>
  </div>
)}

        {!loading && p && (
          <>
            <div className={styles.headTop}>
              <div>
                <span className={styles.statusBadge}>
                  {lunas ? BADGE_KIRIM[p.status_kirim] : STATUS_BAYAR_TEKS[p.status]}
                </span>
                <h1 className={styles.title}>Lacak Pesanan &amp; Pengiriman</h1>
                <p className={styles.desc}>Pantau status pesanan oleh-oleh khas Malang kamu.</p>
              </div>
              <div className={styles.headActions}>
                {p.resi && (
                  <button className={styles.btnOutline} onClick={salinResi}>
                    {copied ? "Tersalin!" : "Salin No. Resi"}
                  </button>
                )}
                {WA_NUMBER && (
                  <a className={styles.btnPrimary} href={waLink} target="_blank" rel="noreferrer">
                    Hubungi CS WA
                  </a>
                )}
              </div>
            </div>

            {list.length > 1 && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "0 0 16px" }}>
                {list.map((o, i) => (
  <button key={o.order_id} onClick={() => setPilih(i)}
    className={i === pilih ? styles.btnPrimary : styles.btnOutline}>
    {tanggal(o.created_at)} · …{o.order_id.slice(-6)}
  </button>
))}
              </div>
            )}

            <div className={styles.card}>
              <div className={styles.orderInfo}>
                <div>
                  <p className={styles.label}>NOMOR PESANAN &amp; RESI</p>
                  <p className={styles.orderNumber}>
                    {p.order_id}{" "}
                    {p.resi && <span className={styles.resiHighlight}>{p.resi}</span>}
                  </p>
                  <p className={styles.subtleText}>
                    {p.kurir ? `Ekspedisi: ${p.kurir}` : "Resi belum tersedia (diisi setelah paket diserahkan ke kurir)"}
                  </p>
                </div>
                <div className={styles.orderInfoRight}>
                  <p className={styles.label}>DIPESAN PADA</p>
                  <p className={styles.eta}>{tanggal(p.created_at)}</p>
                  <p className={styles.subtleText}>Tujuan: {p.alamat || "-"}</p>
                </div>
              </div>

              <hr className={styles.divider} />

              <p className={styles.sectionLabel}>STATUS PROGRES PENGIRIMAN</p>
              {!lunas && (
                <p className={styles.subtleText}>
                  Pengiriman dimulai setelah pembayaran berhasil. Status saat ini: {STATUS_BAYAR_TEKS[p.status]}.
                </p>
              )}
              <div className={styles.steps}>
                {STEPS.map((s, idx) => {
                  const no = idx + 1;
                  const st = statusStep(no);
                  return (
                    <div key={no} className={`${styles.step} ${st === "active" ? styles.stepActive : ""}`}>
                      <span
                        className={`${styles.stepIcon} ${
                          st === "done"
                            ? styles.stepIconDone
                            : st === "active"
                            ? styles.stepIconActive
                            : styles.stepIconWaiting
                        }`}
                      >
                        {st === "done" ? "✓" : no}
                      </span>
                      <p className={styles.stepTitle}>{s.title}</p>
                      <p className={styles.stepSubtitle}>{s.subtitle}</p>
                      <span
                        className={`${styles.stepStatus} ${
                          st === "done"
                            ? styles.stepStatusDone
                            : st === "active"
                            ? styles.stepStatusActive
                            : styles.stepStatusWaiting
                        }`}
                      >
                        {st === "done" ? "Selesai" : st === "active" ? "Sedang Berjalan" : "Menunggu"}
                      </span>
                    </div>
                  );
                })}
              </div>

              <hr className={styles.divider} />

              <p className={styles.sectionLabel}>RINCIAN PESANAN</p>
              <div className={styles.product}>
                <div className={styles.productLeft}>
                  <span className={styles.productIcon}>🍎</span>
                  <div>
                    <p className={styles.productName}>
                      {p.items.length} produk • {p.nama_penerima}
                    </p>
                    <p className={styles.subtleText}>
                      {p.items
                        .map((i) => `${i.nama}${[i.varian, i.ukuran].filter(Boolean).length ? ` (${[i.varian, i.ukuran].filter(Boolean).join(", ")})` : ""} x${i.jumlah}`)
                        .join(", ")}
                    </p>
                  </div>
                </div>
                <div className={styles.productRight}>
                  <p className={styles.label}>Total Pembayaran</p>
                  <p className={styles.price}>{rupiah(p.total)}</p>
                  <p className={styles.paidText}>
                    {lunas
                      ? `Lunas${p.metode_bayar ? ` via ${p.metode_bayar.replace(/_/g, " ").toUpperCase()}` : ""}`
                      : STATUS_BAYAR_TEKS[p.status]}
                  </p>
                </div>
              </div>
            </div>
          </>
        )}
      </section>
    </main>
  );
}