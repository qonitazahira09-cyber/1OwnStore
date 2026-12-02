"use client";

import React, { useEffect, useMemo, useState } from "react";
import styles from "../kelola/kelola.module.css";

/* ------------------------------------------------------------------ */
/*  Helper                                                            */
/* ------------------------------------------------------------------ */

const PENERIMA = ["Orang Tua", "Teman & Rekan", "Si Kecil", "Keluarga"];
const PER_PAGE = 10;

const cx = (...c: Array<string | false | undefined>) => c.filter(Boolean).join(" ");
const rupiah = (n: number) => "Rp " + n.toLocaleString("id-ID");
const digits = (s: string) => s.replace(/\D/g, "");
const fmtInput = (s: string) => {
  const d = digits(s);
  return d ? Number(d).toLocaleString("id-ID") : "";
};
const escapeCsvCell = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;

/* ------------------------------------------------------------------ */
/*  Tipe                                                              */
/* ------------------------------------------------------------------ */

type StatusStok = "Tersedia" | "Stok Menipis" | "Habis";
type Satuan = { id: string; name: string; price: number; stock: number; unit: string };
type PaketIsi = { produkId: string; nama: string; thumbnail: string; jumlah: number; harga: number };
type Paket = {
  id: string;
  name: string;
  sku: string;
  price: number;
  priceOld?: number;
  discount?: string;
  stock: number;
  status: StatusStok;
  thumbnail?: string;
  description?: string;
  penerima?: string;
  aktif?: boolean;  
  isi: PaketIsi[];
};

type IsiForm = { produkId: string; jumlah: number };
type FormState = {
  name: string;
  sku: string;
  penerima: string;
  price: string;
  priceOld: string;
  discount: string;
  description: string;
  foto: string;
  isi: IsiForm[];
};

const kosong = (): FormState => ({
  name: "",
  sku: "",
  penerima: "Keluarga",
  price: "",
  priceOld: "",
  discount: "",
  description: "",
  foto: "",
  isi: [{ produkId: "", jumlah: 1 }],
});

const statusStyle: Record<StatusStok, string> = {
  Tersedia: styles.badgeOk || "",
  "Stok Menipis": styles.badgeWarn || "",
  Habis: styles.badgeOff || "",
};

/* ------------------------------------------------------------------ */
/*  Ikon (sama dengan Kelola Produk)                                  */
/* ------------------------------------------------------------------ */

const Svg = ({ size = 15, children }: { size?: number; children: React.ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">{children}</svg>
);
const S = { stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round" } as const;

const IconTag = () => (
  <Svg size={14}>
    <path d="M20 12.5 12.5 20a2 2 0 0 1-2.8 0l-6.7-6.7a2 2 0 0 1-.6-1.4V5a2 2 0 0 1 2-2h6.9c.5 0 1 .2 1.4.6l6.7 6.7a2 2 0 0 1 .1 2.2Z" {...S} strokeWidth="1.7" />
    <circle cx="7.5" cy="7.5" r="1.3" fill="currentColor" />
  </Svg>
);
const IconDownload = () => (
  <Svg>
    <path d="M12 3v12m0 0-4.5-4.5M12 15l4.5-4.5" {...S} strokeWidth="1.8" />
    <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" {...S} strokeWidth="1.8" />
  </Svg>
);
const IconPlus = () => (
  <Svg><path d="M12 5v14M5 12h14" {...S} strokeWidth="2.2" /></Svg>
);
const IconGift = () => (
  <Svg size={18}>
    <rect x="3" y="8" width="18" height="4" rx="1" {...S} strokeWidth="1.7" />
    <path d="M12 8v13M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" {...S} strokeWidth="1.7" />
    <path d="M7.5 8a2.5 2.5 0 1 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 1 1 0 5" {...S} strokeWidth="1.7" />
  </Svg>
);
const IconCheck = () => (
  <Svg size={18}><path d="m5 13 4.5 4.5L19 8" {...S} strokeWidth="2.2" /></Svg>
);
const IconAlert = () => (
  <Svg size={18}>
    <path d="M12 3 2 20h20L12 3Z" {...S} strokeWidth="1.7" />
    <path d="M12 10v4" {...S} strokeWidth="1.8" />
    <circle cx="12" cy="17" r="1" fill="currentColor" />
  </Svg>
);
const IconCartOff = () => (
  <Svg size={18}>
    <path d="M3 3h2l2.4 12.2a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.6L21 7H6" {...S} strokeWidth="1.7" />
    <circle cx="9.5" cy="20.5" r="1.3" fill="currentColor" />
    <circle cx="17.5" cy="20.5" r="1.3" fill="currentColor" />
  </Svg>
);
const IconSearch = () => (
  <Svg size={16}>
    <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" />
    <path d="m20 20-3.5-3.5" {...S} strokeWidth="1.8" />
  </Svg>
);
const IconEdit = () => (
  <Svg><path d="m16.5 3.5 4 4L8 20H4v-4L16.5 3.5Z" {...S} strokeWidth="1.7" /></Svg>
);
const IconTrash = () => (
  <Svg>
    <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m2 0-1 13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1L6 7h12Z" {...S} strokeWidth="1.7" />
  </Svg>
);

/* ------------------------------------------------------------------ */
/*  Komponen utama                                                    */
/* ------------------------------------------------------------------ */

export default function KelolaPaket() {
  const [paket, setPaket] = useState<Paket[]>([]);
  const [satuan, setSatuan] = useState<Satuan[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [search, setSearch] = useState("");
  const [selectedPenerima, setSelectedPenerima] = useState("Semua");
  const [selectedStatus, setSelectedStatus] = useState("Semua");
  const [page, setPage] = useState(1);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Paket | null>(null);
  const [form, setForm] = useState<FormState>(kosong());

  async function muat() {
    try {
      const [a, b] = await Promise.all([fetch("/api/paket"), fetch("/api/produk")]);
      const pk = a.ok ? await a.json() : [];
      const sat = b.ok ? await b.json() : [];
      setPaket(Array.isArray(pk) ? pk : []);
      setSatuan(Array.isArray(sat) ? sat : []);
    } catch (e) {
      console.error("Gagal memuat paket:", e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    muat();
  }, []);

  // balik ke halaman 1 kalau filter berubah
  useEffect(() => {
    setPage(1);
  }, [search, selectedPenerima, selectedStatus]);

  const stats = useMemo(
    () => ({
      total: paket.length,
      aman: paket.filter((p) => p.status === "Tersedia").length,
      menipis: paket.filter((p) => p.status === "Stok Menipis").length,
      habis: paket.filter((p) => p.status === "Habis").length,
    }),
    [paket]
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return paket.filter((p) => {
      const matchSearch = p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      const matchPenerima = selectedPenerima === "Semua" || p.penerima === selectedPenerima;
      const matchStatus = selectedStatus === "Semua" || p.status === selectedStatus;
      return matchSearch && matchPenerima && matchStatus;
    });
  }, [paket, search, selectedPenerima, selectedStatus]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const tampil = filtered.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);

  const satuanMap = useMemo(() => new Map(satuan.map((s) => [s.id, s])), [satuan]);

  // Ringkasan dari isi yang sedang dipilih di form
  const baris = form.isi
    .map((r) => ({ s: satuanMap.get(r.produkId), jumlah: r.jumlah }))
    .filter((r): r is { s: Satuan; jumlah: number } => !!r.s);
  const hargaNormal = baris.reduce((n, r) => n + r.s.price * r.jumlah, 0);
  const estimasiStok = baris.length
    ? Math.min(...baris.map((r) => Math.floor(r.s.stock / Math.max(1, r.jumlah))))
    : 0;

  /* ---------- ekspor CSV ---------- */
  function handleEksporCsv() {
    if (filtered.length === 0) return;

    const headers = ["ID", "Nama Paket", "SKU", "Penerima", "Isi", "Harga Jual", "Stok", "Status"];
    const rows = filtered.map((p) => [
      escapeCsvCell(p.id),
      escapeCsvCell(p.name),
      escapeCsvCell(p.sku),
      escapeCsvCell(p.penerima ?? ""),
      escapeCsvCell(p.isi.map((i) => `${i.nama} x${i.jumlah}`).join("; ")),
      escapeCsvCell(p.price),
      escapeCsvCell(p.stock),
      escapeCsvCell(p.status),
    ]);

    const csv = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `data-paket-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /* ---------- modal ---------- */
  function bukaTambah() {
    setEditing(null);
    setForm(kosong());
    setShowModal(true);
  }

  function bukaEdit(p: Paket) {
    setEditing(p);
    setForm({
      name: p.name,
      sku: p.sku,
      penerima: p.penerima || "Keluarga",
      price: String(p.price),
      priceOld: p.priceOld ? String(p.priceOld) : "",
      discount: p.discount || "",
      description: p.description || "",
      foto: p.thumbnail || "",
      isi: p.isi.length
        ? p.isi.map((i) => ({ produkId: i.produkId, jumlah: i.jumlah }))
        : [{ produkId: "", jumlah: 1 }],
    });
    setShowModal(true);
  }

  async function hapus(p: Paket) {
    if (!confirm(`Hapus paket "${p.name}"?`)) return;
    const res = await fetch(`/api/paket/${p.id}`, { method: "DELETE" });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      alert(d.message || "Gagal menghapus paket");
      return;
    }
    setPaket((prev) => prev.filter((x) => x.id !== p.id));
  }

    async function handleToggleAktif(p: Paket) {
    const next = p.aktif === false; // kalau sekarang off, jadi on
    const set = (val: boolean) =>
      setPaket((prev) => prev.map((x) => (x.id === p.id ? { ...x, aktif: val } : x)));

    set(next); // langsung berubah di layar
    try {
      const res = await fetch(`/api/paket/${p.id}/aktif`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aktif: next }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message || "Gagal mengubah status paket");
      }
    } catch (err: any) {
      set(!next); // gagal, kembalikan
      alert(err.message || "Gagal mengubah status paket.");
    }
  }

  async function uploadFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("files", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const d = await res.json();
      if (!res.ok) throw new Error(d.message || "Gagal upload foto");
      setForm((f) => ({ ...f, foto: d.urls[0] }));
    } catch (err: any) {
      alert(err.message || "Gagal upload foto");
    } finally {
      setUploading(false);
    }
  }

  const ubahIsi = (i: number, patch: Partial<IsiForm>) =>
    setForm((f) => ({ ...f, isi: f.isi.map((r, idx) => (idx === i ? { ...r, ...patch } : r)) }));
  const tambahIsi = () => setForm((f) => ({ ...f, isi: [...f.isi, { produkId: "", jumlah: 1 }] }));
  const hapusIsi = (i: number) => setForm((f) => ({ ...f, isi: f.isi.filter((_, idx) => idx !== i) }));

  function pakaiHargaNormal() {
    const harga = Number(form.price);
    const persen =
      harga > 0 && hargaNormal > harga ? Math.round(((hargaNormal - harga) / hargaNormal) * 100) : 0;
    setForm((f) => ({
      ...f,
      priceOld: hargaNormal > harga ? String(hargaNormal) : "",
      discount: persen > 0 ? `${persen}%` : "",
    }));
  }

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;

    if (form.isi.some((r) => !r.produkId)) {
      alert("Pilih produk untuk setiap baris isi paket, atau hapus barisnya.");
      return;
    }

    const payload = {
      name: form.name,
      sku: form.sku,
      penerima: form.penerima,
      price: Number(form.price),
      priceOld: form.priceOld ? Number(form.priceOld) : null,
      discount: form.discount || null,
      description: form.description,
      foto: form.foto,
      isi: form.isi.map((r) => ({ produkId: Number(r.produkId), jumlah: r.jumlah })),
    };

    setSaving(true);
    try {
      const isEdit = !!editing;
      const res = await fetch(isEdit ? `/api/paket/${editing!.id}` : "/api/paket", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Gagal menyimpan paket");

      setPaket((prev) =>
        isEdit ? prev.map((p) => (p.id === data.id ? data : p)) : [data, ...prev]
      );
      setShowModal(false);
    } catch (err: any) {
      alert(err.message || "Gagal menyimpan data.");
    } finally {
      setSaving(false);
    }
  }

  /* ---------------------------------------------------------------- */
  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <div>
          <div className={styles.eyebrow}>
            <IconTag />
            <span>Katalog Inventaris</span>
          </div>
          <h1 className={styles.title}>Kelola Paket Bundling</h1>
          <p className={styles.subtitle}>
            Paket dirakit dari produk satuan. Stok paket dihitung otomatis dari stok isinya.
          </p>
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            className={cx(styles.btn, styles.btnGhost)}
            onClick={handleEksporCsv}
            disabled={filtered.length === 0}
          >
            <IconDownload /> Ekspor CSV
          </button>
          <button type="button" className={cx(styles.btn, styles.btnPrimary)} onClick={bukaTambah}>
            <IconPlus /> Tambah Paket
          </button>
        </div>
      </div>

      <div className={styles.stats}>
        <StatCard label="TOTAL PAKET" value={stats.total} unit="SKU" tone="neutral" icon={<IconGift />} />
        <StatCard label="STOK AMAN" value={stats.aman} unit="Paket" tone="ok" icon={<IconCheck />} />
        <StatCard label="STOK MENIPIS" value={stats.menipis} unit="Paket" tone="warn" icon={<IconAlert />} />
        <StatCard label="HABIS" value={stats.habis} unit="Paket" tone="off" icon={<IconCartOff />} />
      </div>

      <div className={styles.filters}>
        <label className={styles.search}>
          <IconSearch />
          <input
            type="text"
            placeholder="Cari nama paket atau SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>

        <select
          className={styles.select}
          value={selectedPenerima}
          onChange={(e) => setSelectedPenerima(e.target.value)}
        >
          <option value="Semua">Semua Penerima</option>
          {PENERIMA.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>

        <select
          className={styles.select}
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
        >
          <option value="Semua">Semua Status Stok</option>
          <option value="Tersedia">Tersedia</option>
          <option value="Stok Menipis">Stok Menipis</option>
          <option value="Habis">Habis</option>
        </select>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Foto</th>
              <th>Nama Paket &amp; SKU</th>
              <th>Penerima</th>
              <th>Isi Paket</th>
              <th className={styles.colNum}>Harga Jual</th>
              <th className={styles.colNum}>Stok (otomatis)</th>
              <th>Status</th>
              <th className={styles.colAksi}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {tampil.map((p) => (
              <tr key={p.id} className={p.aktif === false ? styles.rowOff : undefined}>
                <td>
                  <div className={styles.thumb}>
                    {p.thumbnail ? (
                      <img
                        src={p.thumbnail}
                        alt={p.name}
                        style={{ width: 40, height: 40, objectFit: "cover", borderRadius: 8 }}
                      />
                    ) : (
                      "🎁"
                    )}
                  </div>
                </td>
                <td>
                  <div className={styles.prodName}>{p.name}</div>
                  <div className={styles.prodSku}>SKU: {p.sku}</div>
                </td>
                <td><span className={styles.category}>{p.penerima || "-"}</span></td>
                <td style={{ fontSize: 13 }}>
                  {p.isi.map((i) => `${i.nama} ×${i.jumlah}`).join(", ") || "-"}
                </td>
                <td className={cx(styles.colNum, styles.price)} style={{ whiteSpace: "nowrap" }}>
                  {rupiah(p.price)}
                </td>
                <td className={styles.colNum}>
                  <span className={p.status === "Stok Menipis" ? cx(styles.stock, styles.stockWarn) : styles.stock}>
                    {p.stock}
                  </span>{" "}
                  <span className={styles.unit}>paket</span>
                </td>
                <td>
                  <span className={cx(styles.badge, statusStyle[p.status])}>
                    <i className={styles.badgeDot} />
                    {p.status}
                  </span>
                </td>
                                <td>
                  <div className={styles.rowActions}>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={p.aktif !== false}
                      aria-label={p.aktif !== false ? "Nonaktifkan paket" : "Aktifkan paket"}
                      title={p.aktif !== false ? "Aktif (tampil di halaman paket)" : "Nonaktif (disembunyikan)"}
                      className={p.aktif !== false ? cx(styles.switch, styles.switchOn) : styles.switch}
                      onClick={() => handleToggleAktif(p)}
                    />
                    <button type="button" className={styles.rowBtn} aria-label="Edit Paket" onClick={() => bukaEdit(p)}>
                      <IconEdit />
                    </button>
                    <button
                      type="button"
                      className={cx(styles.rowBtn, styles.rowBtnDanger)}
                      aria-label="Hapus Paket"
                      onClick={() => hapus(p)}
                    >
                      <IconTrash />
                    </button>
                  </div>
                </td>
              </tr>
            ))}

            {tampil.length === 0 && (
              <tr>
                <td colSpan={8} className={styles.empty}>
                  {loading ? "Memuat data..." : "Tidak ada paket yang cocok dengan pencarian/filter."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className={styles.footer}>
        <span className={styles.footerText}>
          Menampilkan {tampil.length} dari {paket.length} paket
        </span>
        <div className={styles.pagination}>
          <button
            type="button"
            className={styles.pageBtn}
            disabled={safePage === 1}
            onClick={() => setPage(safePage - 1)}
          >
            ‹
          </button>
          <button type="button" className={cx(styles.pageBtn, styles.pageBtnActive)}>{safePage}</button>
          <button
            type="button"
            className={styles.pageBtn}
            disabled={safePage >= totalPages}
            onClick={() => setPage(safePage + 1)}
          >
            Next ›
          </button>
        </div>
      </div>

      {showModal && (
        <div className={styles.overlay} onClick={() => setShowModal(false)}>
          <div
            className={styles.modal}
            style={{ maxHeight: "90vh", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>{editing ? "Edit Paket" : "Tambah Paket Baru"}</h2>
              <button type="button" className={styles.modalClose} onClick={() => setShowModal(false)}>✕</button>
            </div>

            <form onSubmit={simpan}>
              {/* ===== 1. Isi paket ===== */}
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>1. Isi Paket (pilih dari produk satuan)</label>
                {form.isi.map((r, i) => (
                  <div key={i} className={styles.formRow} style={{ marginBottom: 8 }}>
                    <select
                      className={styles.formInput}
                      style={{ flex: 3 }}
                      value={r.produkId}
                      onChange={(e) => ubahIsi(i, { produkId: e.target.value })}
                      required
                    >
                      <option value="">— pilih produk —</option>
                      {satuan.map((s) => (
                        <option
                          key={s.id}
                          value={s.id}
                          disabled={form.isi.some((x, idx) => idx !== i && x.produkId === s.id)}
                        >
                          {s.name} — {rupiah(s.price)} (stok {s.stock})
                        </option>
                      ))}
                    </select>
                    <input
                      className={styles.formInput}
                      style={{ flex: 0.6 }}
                      type="number"
                      min={1}
                      max={99}
                      value={r.jumlah}
                      onChange={(e) => ubahIsi(i, { jumlah: Math.max(1, Number(e.target.value) || 1) })}
                    />
                    {form.isi.length > 1 && (
                      <button type="button" className={cx(styles.btn, styles.btnGhost)} onClick={() => hapusIsi(i)}>
                        Hapus
                      </button>
                    )}
                  </div>
                ))}
                <button type="button" className={cx(styles.btn, styles.btnGhost)} onClick={tambahIsi}>
                  <IconPlus /> Tambah Produk ke Paket
                </button>
                <small style={{ display: "block", marginTop: 8, opacity: 0.75 }}>
                  Harga normal isinya: <strong>{rupiah(hargaNormal)}</strong> • Stok paket otomatis:{" "}
                  <strong>{estimasiStok}</strong> (ditentukan produk yang paling cepat habis)
                </small>
              </div>

              {/* ===== 2. Info paket ===== */}
              <div className={styles.formRow}>
                <div className={styles.formGroup} style={{ flex: 3 }}>
                  <label className={styles.formLabel}>2. Nama Paket</label>
                  <input
                    className={styles.formInput}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>SKU</label>
                  <input
                    className={styles.formInput}
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Penerima Bingkisan</label>
                  <select
                    className={styles.formInput}
                    value={form.penerima}
                    onChange={(e) => setForm({ ...form, penerima: e.target.value })}
                  >
                    {PENERIMA.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Harga Paket (Rp)</label>
                  <input
                    className={styles.formInput}
                    type="text"
                    inputMode="numeric"
                    placeholder="85.000"
                    value={fmtInput(form.price)}
                    onChange={(e) => setForm({ ...form, price: digits(e.target.value) })}
                    required
                  />
                </div>
              </div>

              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Harga Coret (opsional)</label>
                  <input
                    className={styles.formInput}
                    type="text"
                    inputMode="numeric"
                    value={fmtInput(form.priceOld)}
                    onChange={(e) => setForm({ ...form, priceOld: digits(e.target.value) })}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Label Diskon (opsional)</label>
                  <input
                    className={styles.formInput}
                    placeholder="misal: 16%"
                    value={form.discount}
                    onChange={(e) => setForm({ ...form, discount: e.target.value })}
                  />
                </div>
              </div>
              <button
                type="button"
                className={cx(styles.btn, styles.btnGhost)}
                style={{ marginBottom: 14 }}
                onClick={pakaiHargaNormal}
                disabled={hargaNormal <= 0 || !form.price}
              >
                Isi harga coret &amp; diskon dari harga normal isinya
              </button>

              {/* ===== 3. Foto ===== */}
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>3. Foto Kombinasi (semua isi dalam satu foto)</label>
                {form.foto && (
                  <img
                    src={form.foto}
                    alt="Foto kombinasi"
                    style={{
                      width: 140,
                      height: 140,
                      objectFit: "cover",
                      borderRadius: 10,
                      border: "1px solid #e5e7eb",
                      marginBottom: 10,
                    }}
                  />
                )}
                <label className={cx(styles.btn, styles.btnGhost)} style={{ cursor: uploading ? "wait" : "pointer" }}>
                  <IconPlus /> {uploading ? "Mengunggah..." : form.foto ? "Ganti Foto" : "Upload Foto"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    disabled={uploading}
                    onChange={uploadFoto}
                  />
                </label>
                <small style={{ display: "block", marginTop: 6, opacity: 0.7 }}>
                  Foto tiap produk isi ditambahkan ke galeri otomatis. Tidak perlu diunggah ulang.
                </small>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Deskripsi Paket</label>
                <textarea
                  className={styles.formInput}
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={cx(styles.btn, styles.btnGhost)} onClick={() => setShowModal(false)}>
                  Batal
                </button>
                <button type="submit" className={cx(styles.btn, styles.btnPrimary)} disabled={saving || uploading}>
                  {saving ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Tambah Paket"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  StatCard                                                          */
/* ------------------------------------------------------------------ */

interface StatCardProps {
  label: string;
  value: number;
  unit: string;
  tone: "neutral" | "ok" | "warn" | "off";
  icon: React.ReactNode;
}

const toneClass: Record<StatCardProps["tone"], string> = {
  neutral: styles.statIconNeutral || "",
  ok: styles.statIconOk || "",
  warn: styles.statIconWarn || "",
  off: styles.statIconOff || "",
};

function StatCard({ label, value, unit, tone, icon }: StatCardProps) {
  return (
    <div className={styles.statCard}>
      <div>
        <span className={styles.statLabel}>{label}</span>
        <div className={styles.statValue}>
          {value}
          <span className={styles.statUnit}>{unit}</span>
        </div>
      </div>
      <div className={cx(styles.statIcon, toneClass[tone])}>{icon}</div>
    </div>
  );
}