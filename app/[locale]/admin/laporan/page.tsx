"use client";

import { useEffect, useMemo, useState } from "react";
import styles from "./laporan.module.css";

interface Sale {
  order_id: string;
  total: number;
  metode_bayar: string | null;
  nama_penerima: string;
  created_at: string;
  paid_at: string | null;
  items: { nama: string; jumlah: number; subtotal: number }[];
}

const PAGE_SIZE = 8;
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const BAR_COLORS = ["#b91c2a", "#f2a30f", "#8d97ab", "#1f2937"];

const rupiah = (n: number) => "Rp " + Math.round(n).toLocaleString("id-ID");
const rupiahShort = (n: number) =>
  n >= 1_000_000 ? `Rp ${(n / 1_000_000).toFixed(1).replace(".", ",")}jt` : rupiah(n);
const saleDate = (s: Sale) => new Date(s.paid_at ?? s.created_at);
const initials = (name: string) =>
  name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
const sum = (list: Sale[]) => list.reduce((a, s) => a + s.total, 0);

export default function LaporanPenjualan() {
  const now = new Date();
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    fetch("/api/admin/laporan")
      .then((r) => {
        if (!r.ok) throw new Error("Gagal mengambil laporan");
        return r.json();
      })
      .then((d) => setSales(Array.isArray(d) ? d : []))
      .catch((e) => console.error(e))
      .finally(() => setLoading(false));
  }, []);

  const inMonth = (y: number, m: number) =>
    sales.filter((s) => {
      const d = saleDate(s);
      return d.getFullYear() === y && d.getMonth() === m;
    });

  const current = useMemo(() => inMonth(ym.y, ym.m), [sales, ym]);
  const previous = useMemo(() => {
    const d = new Date(ym.y, ym.m - 1, 1);
    return inMonth(d.getFullYear(), d.getMonth());
  }, [sales, ym]);

  const omzet = sum(current);
  const prevOmzet = sum(previous);
  const growth = prevOmzet > 0 ? ((omzet - prevOmzet) / prevOmzet) * 100 : null;
  const aov = current.length ? omzet / current.length : 0;

  /* ---- tren mingguan ---- */
  const weeks = useMemo(() => {
    const lastDay = new Date(ym.y, ym.m + 1, 0).getDate();
    const w = [0, 1, 2, 3].map((i) => ({
      label: `Minggu ${i + 1}`,
      range: `${i * 7 + 1}-${i === 3 ? lastDay : (i + 1) * 7}`,
      value: 0,
    }));
    current.forEach((s) => {
      w[Math.min(3, Math.floor((saleDate(s).getDate() - 1) / 7))].value += s.total;
    });
    return w;
  }, [current, ym]);
  const maxWeek = Math.max(...weeks.map((w) => w.value), 1);
  const bestWeek = weeks.some((w) => w.value > 0)
    ? weeks.reduce((a, b) => (b.value > a.value ? b : a))
    : null;

  /* ---- komposisi per produk ---- */
  const { topProducts, bestSeller } = useMemo(() => {
    const map = new Map<string, { revenue: number; qty: number }>();
    current.forEach((s) =>
      s.items.forEach((i) => {
        const p = map.get(i.nama) ?? { revenue: 0, qty: 0 };
        p.revenue += i.subtotal;
        p.qty += i.jumlah;
        map.set(i.nama, p);
      })
    );
    const list = Array.from(map, ([nama, v]) => ({ nama, ...v }));
    const total = list.reduce((a, p) => a + p.revenue, 0) || 1;
    return {
      topProducts: [...list].sort((a, b) => b.revenue - a.revenue).slice(0, 4).map((p) => ({ ...p, pct: (p.revenue / total) * 100 })),
      bestSeller: [...list].sort((a, b) => b.qty - a.qty)[0],
    };
  }, [current]);

  /* ---- riwayat ---- */
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return current.filter((s) => s.order_id.toLowerCase().includes(q) || s.nama_penerima.toLowerCase().includes(q));
  }, [current, search]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function moveMonth(delta: number) {
    const d = new Date(ym.y, ym.m + delta, 1);
    setYm({ y: d.getFullYear(), m: d.getMonth() });
    setPage(1);
  }

  function handleExport() {
    const head = ["Tanggal", "No Transaksi", "Pembeli", "Metode", "Total"];
    const body = filtered.map((s) => [
      saleDate(s).toLocaleString("id-ID"),
      s.order_id,
      s.nama_penerima,
      s.metode_bayar ?? "",
      s.total,
    ]);
    const csv = [head, ...body]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = `laporan-${ym.y}-${String(ym.m + 1).padStart(2, "0")}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const periode = `${BULAN[ym.m]} ${ym.y}`;

  return (
    <div className={styles.wrapper}>
      {/* Banner */}
      <section className={styles.hero}>
        <div>
          <span className={styles.heroPill}>FINANCIAL ANALYTICS</span>
          <h1 className={styles.heroTitle}>Laporan Penjualan Toko</h1>
          <p className={styles.heroText}>
            Rekapitulasi omzet dan riwayat transaksi oleh-oleh khas Malang dari pembayaran yang sudah lunas.
          </p>
        </div>
        <div className={styles.heroActions}>
          <div className={styles.monthPicker}>
            <button type="button" onClick={() => moveMonth(-1)} aria-label="Bulan sebelumnya">‹</button>
            <span>{periode}</span>
            <button type="button" onClick={() => moveMonth(1)} aria-label="Bulan berikutnya">›</button>
          </div>
          <button type="button" className={styles.exportBtn} onClick={handleExport}>
            Ekspor CSV
          </button>
        </div>
      </section>

      {/* KPI */}
      <div className={styles.kpis}>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>TOTAL OMZET KOTOR</span>
          <strong className={styles.kpiValue}>{rupiah(omzet)}</strong>
          {growth !== null && (
            <span className={growth >= 0 ? styles.up : styles.down}>
              {growth >= 0 ? "▲" : "▼"} {Math.abs(growth).toFixed(1)}%{" "}
              <span className={styles.muted}>dibanding bulan lalu</span>
            </span>
          )}
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>TOTAL PESANAN LUNAS</span>
          <strong className={styles.kpiValue}>{current.length} Transaksi</strong>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>RATA-RATA BELANJA (AOV)</span>
          <strong className={styles.kpiValue}>{rupiah(aov)}</strong>
        </div>
      </div>

      {/* Tren + komposisi */}
      <div className={styles.grid2}>
        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Tren Omzet Mingguan</h2>
          <p className={styles.muted}>{periode}</p>
          <div className={styles.bars}>
            {weeks.map((w) => (
              <div key={w.label} className={styles.barCol}>
                <div className={styles.barTrack} title={rupiah(w.value)}>
                  <div
                    className={w === bestWeek ? styles.barBest : styles.bar}
                    style={{ height: `${(w.value / maxWeek) * 100}%` }}
                  />
                </div>
                <span className={styles.barLabel}>{w.label}</span>
                <span className={styles.barRange}>{rupiahShort(w.value)}</span>
                <span className={styles.barRange}>{w.range}</span>
              </div>
            ))}
          </div>
          {bestWeek && (
            <p className={styles.note}>
              Penjualan tertinggi terjadi pada <b>{bestWeek.label}</b> ({rupiah(bestWeek.value)}).
            </p>
          )}
        </section>

        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Komposisi Penjualan</h2>
          <p className={styles.muted}>Produk dengan omzet terbesar bulan ini.</p>
          {topProducts.map((p, i) => (
            <div key={p.nama} className={styles.compRow}>
              <div className={styles.compHead}>
                <span>{p.nama}</span>
                <span>{p.pct.toFixed(0)}% ({rupiahShort(p.revenue)})</span>
              </div>
              <div className={styles.compTrack}>
                <div className={styles.compFill} style={{ width: `${p.pct}%`, background: BAR_COLORS[i] }} />
              </div>
            </div>
          ))}
          {topProducts.length === 0 && <p className={styles.muted}>Belum ada penjualan.</p>}
          {bestSeller && (
            <div className={styles.bestSeller}>
              <small>BEST SELLER</small>
              <div>{bestSeller.nama} ({bestSeller.qty} terjual)</div>
            </div>
          )}
        </section>
      </div>

      {/* Riwayat */}
      <section className={styles.panel}>
        <div className={styles.historyHead}>
          <div>
            <h2 className={styles.panelTitle}>Riwayat Transaksi</h2>
            <p className={styles.muted}>Transaksi yang sudah lunas pada {periode}.</p>
          </div>
          <input
            className={styles.search}
            placeholder="Filter no. transaksi / nama..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Tanggal &amp; Jam</th>
                <th>No. Transaksi</th>
                <th>Nama Pembeli</th>
                <th>Metode Bayar</th>
                <th className={styles.num}>Total Omzet</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => {
                const d = saleDate(s);
                return (
                  <tr key={s.order_id}>
                    <td>
                      <div className={styles.strong}>
                        {d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })}
                      </div>
                      <div className={styles.muted}>
                        {d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}
                      </div>
                    </td>
                    <td className={styles.orderNo}>{s.order_id}</td>
                    <td>
                      <span className={styles.avatar}>{initials(s.nama_penerima)}</span>
                      <span className={styles.strong}>{s.nama_penerima}</span>
                    </td>
                    <td>{s.metode_bayar ?? "-"}</td>
                    <td className={cxNum}>{rupiah(s.total)}</td>
                    <td><span className={styles.badge}>✓ Lunas</span></td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className={styles.empty}>
                    {loading ? "Memuat data..." : "Belum ada transaksi pada bulan ini."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className={styles.footer}>
          <span className={styles.muted}>
            Menampilkan {rows.length} dari {filtered.length} transaksi lunas
          </span>
          <div className={styles.pagination}>
            <button type="button" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>‹</button>
            <button type="button" className={styles.pageActive}>{page}</button>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>›</button>
          </div>
        </div>
      </section>
    </div>
  );
}

const cxNum = `${styles.num} ${styles.strong}`;