"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import styles from "./dashboard.module.css";

interface Dashboard {
  toko: string;
  omzet: number;
  pertumbuhan: number | null;
  jumlahLunas: number;
  perluKemas: number;
  dikirim: number;
  terbaru: {
    order_id: string;
    status: "menunggu" | "dibayar";
    status_kirim: string | null;
    total: number;
    metode_bayar: string | null;
    nama_penerima: string;
    created_at: string;
    items: { nama: string; jumlah: number }[];
  }[];
  terlaris: {
    nama: string;
    terjual: number;
    harga: number;
    stok: number;
    unit: string;
    thumbnail: string | null;
  } | null;
}

const rupiah = (n: number) => "Rp " + Math.round(n).toLocaleString("id-ID");

function statusOf(p: Dashboard["terbaru"][number]) {
  if (p.status === "menunggu") return { label: "Menunggu Bayar", cls: styles.stWait };
  if (p.status_kirim === "diterima") return { label: "Selesai", cls: styles.stDone };
  if (p.status_kirim === "dikirim") return { label: "Dikirim", cls: styles.stShip };
  return { label: "Diproses", cls: styles.stProc };
}

export default function DashboardAdmin() {
  const { locale } = useParams<{ locale: string }>();
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/dashboard")
      .then((r) => {
        if (!r.ok) throw new Error("Gagal memuat dashboard");
        return r.json();
      })
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  if (!data) return <div className={styles.wrapper}>{error || "Memuat data..."}</div>;

  const pesananUrl = `/${locale}/admin/pesanan`;
  const aov = data.jumlahLunas ? data.omzet / data.jumlahLunas : 0;
  const t = data.terlaris;

  return (
    <div className={styles.wrapper}>
      <section className={styles.hero}>
        <div>
          <h1 className={styles.heroTitle}>Selamat Datang, Admin {data.toko}!</h1>
          <p className={styles.heroText}>Ringkasan operasional toko dan pesanan oleh-oleh hari ini.</p>
        </div>
        
      </section>

      <div className={styles.kpis}>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Total Pendapatan Bulan Ini</span>
          <strong className={styles.kpiValue}>{rupiah(data.omzet)}</strong>
          {data.pertumbuhan !== null && (
            <span className={data.pertumbuhan >= 0 ? styles.up : styles.down}>
              {data.pertumbuhan >= 0 ? "▲" : "▼"} {Math.abs(data.pertumbuhan).toFixed(1)}%{" "}
              <span className={styles.muted}>vs bulan lalu</span>
            </span>
          )}
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Pesanan Berhasil Bulan Ini</span>
          <strong className={styles.kpiValue}>{data.jumlahLunas} Pesanan</strong>
          <span className={styles.muted}>Rata-rata {rupiah(aov)} / transaksi</span>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Perlu Dikemas</span>
          <strong className={styles.kpiAlert}>{data.perluKemas} Pesanan</strong>
          <span className={styles.muted}>Sudah dibayar, segera kemas dan isi resi.</span>
        </div>
      </div>

      <div className={styles.grid}>
        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <h2 className={styles.panelTitle}>Pesanan Masuk Terbaru</h2>
            <Link href={pesananUrl} className={styles.link}>Lihat Semua Pesanan →</Link>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>No. Pesanan</th>
                  <th>Pembeli</th>
                  <th>Item</th>
                  <th>Total &amp; Metode</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.terbaru.map((p) => {
                  const st = statusOf(p);
                  const sisa = p.items.length - 2;
                  return (
                    <tr key={p.order_id}>
                      <td>
                        <div className={styles.orderNo}>{p.order_id}</div>
                        <div className={styles.muted}>
                          {new Date(p.created_at).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                        </div>
                      </td>
                      <td className={styles.strong}>{p.nama_penerima}</td>
                      <td>
                        {p.items.slice(0, 2).map((i, idx) => (
                          <div key={idx}>{i.jumlah}× {i.nama}</div>
                        ))}
                        {sisa > 0 && <div className={styles.muted}>+{sisa} item lainnya</div>}
                      </td>
                      <td>
                        <div className={styles.strong}>{rupiah(p.total)}</div>
                        <div className={styles.muted}>{p.metode_bayar ?? "-"}</div>
                      </td>
                      <td><span className={`${styles.badge} ${st.cls}`}>{st.label}</span></td>
                    </tr>
                  );
                })}
                {data.terbaru.length === 0 && (
                  <tr><td colSpan={5} className={styles.empty}>Belum ada pesanan masuk.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <div className={styles.side}>
          <section className={styles.panel}>
            <div className={styles.panelHead}>
              <h2 className={styles.panelTitleSm}>Produk Terlaris Bulan Ini</h2>
              <span className={styles.top}>TOP 1</span>
            </div>
            {t ? (
              <>
                <div className={styles.product}>
                  <div className={styles.thumb}>
                    {t.thumbnail ? <img src={t.thumbnail} alt={t.nama} /> : "📦"}
                  </div>
                  <div>
                    <strong>{t.nama}</strong>
                    <div className={styles.muted}>Terjual {t.terjual} {t.unit}</div>
                    <div className={styles.price}>{rupiah(t.harga)}</div>
                  </div>
                </div>
                <div className={styles.stock}>
                  <span className={styles.muted}>Sisa Stok Fisik:</span>
                  <strong>{t.stok} {t.unit}</strong>
                </div>
              </>
            ) : (
              <p className={styles.muted}>Belum ada penjualan bulan ini.</p>
            )}
          </section>

          <section className={styles.panel}>
            <h2 className={styles.panelTitleSm}>Layanan Pengiriman</h2>
            <div className={styles.shipRow}>
              <span>Siap Kirim (perlu resi)</span>
              <strong>{data.perluKemas} Pesanan</strong>
            </div>
            <div className={styles.shipRow}>
              <span>Sedang Dikirim</span>
              <strong>{data.dikirim} Pesanan</strong>
            </div>
            <Link href={pesananUrl} className={styles.btnLink}>Kelola Pesanan</Link>
          </section>
        </div>
      </div>
    </div>
  );
}