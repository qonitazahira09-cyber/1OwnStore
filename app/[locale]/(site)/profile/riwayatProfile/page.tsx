//riwayatProfile/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import Sprofile from "@/components/Sprofile";
import styles from "./riwayatPro.module.css";
import { Link, useRouter } from "@/i18n/routing";

type Pesanan = {
  order_id: string;
  status: "menunggu" | "dibayar" | "gagal" | "kadaluarsa" | "dibatalkan";
  status_kirim: "diproses" | "diserahkan" | "dalam_perjalanan" | "diterima";
  kurir: string | null;
  total: number;
  created_at: string;
  items: {
    produk_id: number | null;
    nama: string;
    varian: string;
    ukuran: string;
    jumlah: number;
  }[];
};

type Kategori = "selesai" | "berjalan" | "batal";
type Tab = "semua" | Kategori;

const PER_PAGE = 5;

const rupiah = (n: number) => "Rp " + n.toLocaleString("id-ID");
const tanggal = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

function kategori(p: Pesanan): Kategori {
  if (p.status === "dibayar" && p.status_kirim === "diterima") return "selesai";
  if (p.status === "gagal" || p.status === "kadaluarsa" || p.status === "dibatalkan") return "batal";
  return "berjalan";
}

const LABEL_KIRIM: Record<Pesanan["status_kirim"], string> = {
  diproses: "Sedang Dikemas",
  diserahkan: "Diserahkan ke Kurir",
  dalam_perjalanan: "Dalam Perjalanan",
  diterima: "Selesai",
};

const LABEL_BATAL: Record<string, string> = {
  gagal: "Pembayaran Gagal",
  kadaluarsa: "Kedaluwarsa",
  dibatalkan: "Dibatalkan",
};

function labelStatus(p: Pesanan) {
  const k = kategori(p);
  if (k === "selesai") return "✓ Selesai";
  if (k === "batal") return LABEL_BATAL[p.status] ?? "Dibatalkan";
  return p.status === "menunggu" ? "Menunggu Pembayaran" : LABEL_KIRIM[p.status_kirim];
}

function iconStatus(p: Pesanan) {
  const k = kategori(p);
  return k === "selesai" ? "🎁" : k === "batal" ? "✖️" : "📦";
}

export default function RiwayatBelanjaPage() {
  const router = useRouter();
  const [list, setList] = useState<Pesanan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("semua");
  const [cari, setCari] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/pesanan/saya", { cache: "no-store" });
        if (res.status === 401) {
          router.push("/masuk");
          return;
        }
        if (!res.ok) throw new Error();
        const json = await res.json();
        setList(json.pesanan ?? []);
      } catch {
        setError("Gagal memuat riwayat. Coba muat ulang halaman.");
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hitung = useMemo(() => {
    const c = { semua: list.length, selesai: 0, berjalan: 0, batal: 0 };
    for (const p of list) c[kategori(p)]++;
    return c;
  }, [list]);

  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return list.filter(
      (p) =>
        (tab === "semua" || kategori(p) === tab) &&
        (q === "" || p.order_id.toLowerCase().includes(q))
    );
  }, [list, tab, cari]);

  const totalHalaman = Math.max(1, Math.ceil(tersaring.length / PER_PAGE));
  const halaman = Math.min(page, totalHalaman);
  const tampil = tersaring.slice((halaman - 1) * PER_PAGE, halaman * PER_PAGE);

  const tabs: { key: Tab; label: string }[] = [
    { key: "semua", label: `Semua (${hitung.semua})` },
    { key: "berjalan", label: `Berjalan (${hitung.berjalan})` },
    { key: "selesai", label: `Selesai (${hitung.selesai})` },
    { key: "batal", label: `Dibatalkan (${hitung.batal})` },
  ];

  return (
    <main className={styles.wrapper}>
      <Sprofile />

      <section className={styles.content}>
        <div className={styles.headTop}>
          <div>
            <h1 className={styles.title}>Riwayat Belanja &amp; Pesanan</h1>
            <p className={styles.desc}>
              Pantau rekam jejak pesanan oleh-oleh dan pembelian produk Anda.
            </p>
          </div>
          <div className={styles.totalBox}>
            <span className={styles.totalIcon}>🎀</span>
            <div>
              <p className={styles.totalLabel}>Total Transaksi</p>
              <p className={styles.totalValue}>{hitung.semua} Pesanan</p>
            </div>
          </div>
        </div>

        <div className={styles.filterBar}>
          <div className={styles.tabs}>
            {tabs.map((t) => (
              <button
                key={t.key}
                className={`${styles.tab} ${tab === t.key ? styles.tabActive : ""}`}
                onClick={() => {
                  setTab(t.key);
                  setPage(1);
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className={styles.searchBox}>
            <input
              type="text"
              placeholder="Cari nomor pesanan..."
              className={styles.searchInput}
              value={cari}
              onChange={(e) => {
                setCari(e.target.value);
                setPage(1);
              }}
            />
            <span className={styles.searchIcon}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m21 21-4.34-4.34" />
                <circle cx="11" cy="11" r="8" />
              </svg>
            </span>
          </div>
        </div>

        {loading && <p className={styles.empty}>Memuat riwayat...</p>}
        {!loading && error && <p className={styles.empty}>{error}</p>}

        {!loading && !error && tersaring.length === 0 && (
          <div className={styles.empty}>
            <p>
              {list.length === 0
                ? "Kamu belum punya pesanan."
                : "Tidak ada pesanan yang cocok dengan filter ini."}
            </p>
            {list.length === 0 && <Link href="/katalog">Mulai belanja →</Link>}
          </div>
        )}

        <div className={styles.orderList}>
          {tampil.map((o) => {
            const k = kategori(o);
            const pertama = o.items[0];
            const sisa = o.items.length - 1;
            const bisaBeliLagi = pertama?.produk_id != null;

            return (
              <div key={o.order_id} className={styles.orderCard}>
                <div className={styles.orderHead}>
                  <p className={styles.orderMeta}>
                    <span className={styles.orderNo}>{o.order_id}</span>
                    <span className={styles.dotSep}>•</span>
                    <span>{tanggal(o.created_at)}</span>
                    {o.kurir && (
                      <>
                        <span className={styles.dotSep}>•</span>
                        <span className={styles.tagNeutral}>{o.kurir}</span>
                      </>
                    )}
                  </p>
                  <span
                    className={
                      k === "selesai"
                        ? styles.tagSuccess
                        : k === "batal"
                        ? styles.tagDanger
                        : styles.tagPending
                    }
                  >
                    {labelStatus(o)}
                  </span>
                </div>

                <hr className={styles.divider} />

                <div className={styles.productRow}>
                  <div className={styles.productLeft}>
                    <span className={styles.productIcon}>{iconStatus(o)}</span>
                    <div>
                      <p className={styles.productName}>
                        {pertama?.nama ?? "Pesanan"}
                        {sisa > 0 && ` + ${sisa} produk lainnya`}
                      </p>
                      <p className={styles.productDesc}>
                        {o.items
                          .map((i) => {
                            const opsi = [i.varian, i.ukuran].filter(Boolean).join(", ");
                            return `${i.nama}${opsi ? ` (${opsi})` : ""} x${i.jumlah}`;
                          })
                          .join(", ")}
                      </p>
                    </div>
                  </div>
                  <div className={styles.productRight}>
                    <p className={styles.label}>Total Belanja</p>
                    <p className={styles.price}>{rupiah(o.total)}</p>
                  </div>
                </div>

                <div className={styles.actionRow}>
                  <Link href={`/berhasil?order=${encodeURIComponent(o.order_id)}`} className={styles.btnOutline}>
                    Lihat Rincian
                  </Link>
                  {k === "berjalan" && (
                    <Link href="/profile/lacak" className={styles.btnOutline}>
                      Lacak Pesanan
                    </Link>
                  )}
                  {bisaBeliLagi && (
                    <Link href={`/katalog/${pertama.produk_id}`} className={styles.btnPrimary}>
                      Beli Lagi
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {!loading && tersaring.length > PER_PAGE && (
          <div className={styles.pagination}>
            <button className={styles.pageBtn} disabled={halaman === 1} onClick={() => setPage(halaman - 1)}>
              Sebelumnya
            </button>
            {Array.from({ length: totalHalaman }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                className={`${styles.pageBtn} ${n === halaman ? styles.pageBtnActive : ""}`}
                onClick={() => setPage(n)}
              >
                {n}
              </button>
            ))}
            <button className={styles.pageBtn} disabled={halaman === totalHalaman} onClick={() => setPage(halaman + 1)}>
              Selanjutnya
            </button>
          </div>
        )}
      </section>
    </main>
  );
}