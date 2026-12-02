"use client";

import { useEffect, useMemo, useState } from "react";
import styles from "./pesanan.module.css";

interface OrderItem {
  nama: string;
  varian: string | null;
  ukuran: string | null;
  jumlah: number;
}

interface Order {
  id: number;
  order_id: string;
  status: "menunggu" | "dibayar" | "diperjalanan";
  status_kirim: string | null;
  kurir: string | null;
  resi: string | null;
  ongkir: number;
  total: number;
  metode_bayar: string | null;
  nama_penerima: string;
  telepon: string;
  alamat: string;
  created_at: string;
  items: OrderItem[];
}

type Tab = "belum_bayar" | "diproses" | "dikirim" | "selesai";

const TABS: { key: Tab; label: string }[] = [
  { key: "belum_bayar", label: "Belum Bayar" },
  { key: "diproses", label: "Perlu Dikemas" },
  { key: "dikirim", label: "Dikirim" },
  { key: "selesai", label: "Selesai" },
];

const PAGE_SIZE = 10;

const cx = (...c: Array<string | false | undefined>) => c.filter(Boolean).join(" ");
const rupiah = (n: number) => "Rp " + n.toLocaleString("id-ID");
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

function tabOf(o: Order): Tab {
  if (o.status === "menunggu") return "belum_bayar";
  if (o.status_kirim === "diterima") return "selesai";
  if (o.status_kirim === "dikirim") return "dikirim";
  return "diproses";
}

export default function KelolaPesanan() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [tab, setTab] = useState<Tab>("diproses");
  const [search, setSearch] = useState("");
  const [courier, setCourier] = useState("Semua");
  const [newestFirst, setNewestFirst] = useState(true);
  const [page, setPage] = useState(1);
  const [resiInput, setResiInput] = useState<Record<number, string>>({});

  useEffect(() => {
    fetch("/api/admin/pesanan")
      .then((r) => {
        if (!r.ok) throw new Error("Gagal mengambil pesanan");
        return r.json();
      })
      .then((d) => setOrders(Array.isArray(d) ? d : []))
      .catch((e) => console.error(e))
      .finally(() => setLoading(false));
  }, []);

  const count = useMemo(() => {
    const c: Record<Tab, number> = { belum_bayar: 0, diproses: 0, dikirim: 0, selesai: 0 };
    orders.forEach((o) => c[tabOf(o)]++);
    return c;
  }, [orders]);

  const couriers = useMemo(
    () => ["Semua", ...Array.from(new Set(orders.map((o) => o.kurir).filter(Boolean) as string[]))],
    [orders]
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return orders
      .filter((o) => tabOf(o) === tab)
      .filter((o) => courier === "Semua" || o.kurir === courier)
      .filter(
        (o) =>
          o.nama_penerima.toLowerCase().includes(q) ||
          o.order_id.toLowerCase().includes(q) ||
          (o.resi ?? "").toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const d = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        return newestFirst ? d : -d;
      });
  }, [orders, tab, courier, search, newestFirst]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  async function updateOrder(o: Order, status_kirim: "dikirim" | "diterima", resi?: string) {
    setBusyId(o.id);
    try {
      const res = await fetch(`/api/admin/pesanan/${o.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status_kirim, resi }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message || "Gagal memperbarui pesanan");
      }
      setOrders((prev) =>
        prev.map((x) => (x.id === o.id ? { ...x, status_kirim, resi: resi ?? x.resi } : x))
      );
    } catch (e: any) {
      alert(e.message || "Terjadi kesalahan.");
    } finally {
      setBusyId(null);
    }
  }

  function handleKirim(o: Order) {
    const resi = (resiInput[o.id] ?? "").trim();
    if (!resi) return alert("Isi nomor resi terlebih dahulu.");
    updateOrder(o, "dikirim", resi);
  }

  function handleExport() {
    const head = ["No Pesanan", "Tanggal", "Penerima", "Telepon", "Alamat", "Item", "Total", "Kurir", "Resi"];
    const body = filtered.map((o) => [
      o.order_id,
      fmtDate(o.created_at),
      o.nama_penerima,
      o.telepon,
      o.alamat,
      o.items.map((i) => `${i.jumlah}x ${i.nama}`).join("; "),
      o.total,
      o.kurir ?? "",
      o.resi ?? "",
    ]);
    const csv = [head, ...body]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = `rekap-pesanan-${tab}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function changeTab(t: Tab) {
    setTab(t);
    setPage(1);
  }

  return (
    <div className={styles.wrapper}>
      <section className={styles.hero}>
        <div>
          <span className={styles.heroPill}>
            <i className={styles.liveDot} /> Pembayaran otomatis via Midtrans
          </span>
          <h1 className={styles.heroTitle}>Kelola Pesanan &amp; Pengiriman</h1>
          <p className={styles.heroText}>
            Pesanan yang sudah dibayar langsung masuk ke sini. Kemas barang, isi nomor resi, dan
            pantau statusnya sampai selesai.
          </p>
        </div>
        <div className={styles.heroCard}>
          <div>
            <small>PERLU TINDAKAN</small>
            <strong>{count.diproses} Pesanan</strong>
          </div>
        </div>
      </section>

      <div className={styles.stats}>
        <Stat label="BELUM BAYAR" value={count.belum_bayar} hint="Menunggu pembayaran" active={tab === "belum_bayar"} onClick={() => changeTab("belum_bayar")} />
        <Stat label="PERLU DIKEMAS" value={count.diproses} hint="Sudah dibayar" active={tab === "diproses"} onClick={() => changeTab("diproses")} highlight />
        <Stat label="DIKIRIM" value={count.dikirim} hint="Dalam pengiriman" active={tab === "dikirim"} onClick={() => changeTab("dikirim")} />
        <Stat label="SELESAI" value={count.selesai} hint="Sudah diterima" active={tab === "selesai"} onClick={() => changeTab("selesai")} />
      </div>

      <div className={styles.toolbar}>
        <div className={styles.tabs}>
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              className={cx(styles.tab, tab === t.key && styles.tabActive)}
              onClick={() => changeTab(t.key)}
            >
              {t.label} <span className={styles.tabCount}>{count[t.key]}</span>
            </button>
          ))}
        </div>
        <button type="button" className={styles.btnGhost} onClick={handleExport}>
          Export Rekap
        </button>
      </div>

      <div className={styles.filters}>
        <input
          className={styles.search}
          placeholder="Cari nama penerima, No. Pesanan, atau resi..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <select
          className={styles.select}
          value={courier}
          onChange={(e) => {
            setCourier(e.target.value);
            setPage(1);
          }}
        >
          {couriers.map((c) => (
            <option key={c} value={c}>
              {c === "Semua" ? "Semua Kurir" : c}
            </option>
          ))}
        </select>
        <button type="button" className={styles.btnGhost} onClick={() => setNewestFirst((v) => !v)}>
          {newestFirst ? "Terbaru ↓" : "Terlama ↑"}
        </button>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>No. Pesanan</th>
              <th>Waktu &amp; Penerima</th>
              <th>Rincian Item</th>
              <th className={styles.num}>Total Bayar</th>
              <th>Metode</th>
              <th>Resi Pengiriman</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id}>
                <td>
                  <div className={styles.orderNo}>{o.order_id}</div>
                  <div className={styles.courier}>{o.kurir ?? "-"}</div>
                </td>
                <td>
                  <div className={styles.buyer}>{o.nama_penerima}</div>
                  <div className={styles.muted}>
                    {fmtDate(o.created_at)} · {o.telepon}
                  </div>
                  <div className={styles.muted}>{o.alamat}</div>
                </td>
                <td>
                  {o.items.map((i, idx) => (
                    <div key={idx} className={styles.item}>
                      {i.jumlah}× {i.nama}
                      {(i.varian || i.ukuran) && (
                        <span className={styles.muted}> ({[i.varian, i.ukuran].filter(Boolean).join(", ")})</span>
                      )}
                    </div>
                  ))}
                </td>
                <td className={styles.num}>
                  <div className={styles.total}>{rupiah(o.total)}</div>
                  <div className={styles.muted}>Ongkir {rupiah(o.ongkir)}</div>
                </td>
                <td>
                  <span className={cx(styles.chip, o.status === "dibayar" ? styles.chipOk : styles.chipWait)}>
                    {o.metode_bayar ?? "-"} · {o.status === "dibayar" ? "Lunas" : "Menunggu"}
                  </span>
                </td>
                <td>
                  {tab === "diproses" ? (
                    <input
                      className={styles.resiInput}
                      placeholder="Isi No. Resi..."
                      value={resiInput[o.id] ?? ""}
                      onChange={(e) => setResiInput((p) => ({ ...p, [o.id]: e.target.value }))}
                    />
                  ) : (
                    <span className={styles.resi}>{o.resi || "-"}</span>
                  )}
                </td>
                <td className={styles.actionCell}>
                  {tab === "diproses" && (
                    <button type="button" className={styles.btnPrimary} disabled={busyId === o.id} onClick={() => handleKirim(o)}>
                      {busyId === o.id ? "..." : "Kirim"}
                    </button>
                  )}
                  {tab === "dikirim" && (
                    <button type="button" className={styles.btnPrimary} disabled={busyId === o.id} onClick={() => updateOrder(o, "diterima")}>
                      {busyId === o.id ? "..." : "Selesai"}
                    </button>
                  )}
                </td>
              </tr>
            ))}

            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className={styles.empty}>
                  {loading ? "Memuat data..." : "Tidak ada pesanan pada tab ini."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className={styles.footer}>
        <span className={styles.muted}>
          Menampilkan {rows.length} dari {filtered.length} pesanan
        </span>
        <div className={styles.pagination}>
          <button type="button" className={styles.pageBtn} disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
            ‹
          </button>
          <button type="button" className={cx(styles.pageBtn, styles.pageBtnActive)}>
            {page}
          </button>
          <button type="button" className={styles.pageBtn} disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            ›
          </button>
        </div>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
  active,
  highlight,
  onClick,
}: {
  label: string;
  value: number;
  hint: string;
  active: boolean;
  highlight?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={cx(styles.statCard, highlight && styles.statHighlight, active && styles.statActive)}
      onClick={onClick}
    >
      <span className={styles.statLabel}>{label}</span>
      <span className={styles.statValue}>{value}</span>
      <span className={styles.statHint}>{hint}</span>
    </button>
  );
}