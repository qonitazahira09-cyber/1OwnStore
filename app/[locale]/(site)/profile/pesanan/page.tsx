"use client";

// app/[locale]/(site)/profile/pesanan/page.tsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Script from "next/script";
import Sprofile from "@/components/Sprofile";
import { Link, useRouter } from "@/i18n/routing";
import styles from "./pesanan.module.css";
// Sementara: pakai .wrapper asli halaman lain supaya jarak dari pinggir identik
import layout from "../riwayatProfile/riwayatPro.module.css";

declare global {
  interface Window {
    snap: any;
  }
}

type Pesanan = {
  order_id: string;
  status: "menunggu" | "dibayar" | "gagal" | "kadaluarsa" | "dibatalkan";
  status_kirim: "diproses" | "diserahkan" | "dalam_perjalanan" | "diterima";
  kurir: string | null;
  resi?: string | null;
  total: number;
  subtotal?: number;
  ongkir?: number;
  metode_bayar?: string | null;
  nama_penerima?: string;
  telepon?: string;
  alamat?: string;
  created_at: string;
  paid_at?: string | null;
  items: {
    produk_id?: number | null;
    nama: string;
    varian: string;
    ukuran: string;
    jumlah: number;
    harga?: number;
  }[];
};

type Tab = "semua" | "bayar" | "berjalan" | "selesai" | "batal";

const BATAS_MS = 24 * 60 * 60 * 1000;
const PER_HALAMAN = 6;
const WA_NUMBER = process.env.NEXT_PUBLIC_WA_NUMBER ?? "";
const TABS: { key: Tab; label: string }[] = [
  { key: "semua", label: "Semua" },
  { key: "bayar", label: "Belum bayar" },
  { key: "berjalan", label: "Berjalan" },
  { key: "selesai", label: "Selesai" },
  { key: "batal", label: "Batal" },
];
const STEPS = ["Pesanan dibuat", "Dibayar", "Dikemas", "Dikirim", "Diterima"];

const rupiah = (n: number) => "Rp " + n.toLocaleString("id-ID");
const tgl = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
const opsi = (i: Pesanan["items"][number]) => [i.varian, i.ukuran].filter(Boolean).join(", ");

function kategori(p: Pesanan): Exclude<Tab, "semua"> {
  if (p.status === "menunggu") return "bayar";
  if (p.status === "dibayar") return p.status_kirim === "diterima" ? "selesai" : "berjalan";
  return "batal";
}

// langkah yang sedang berjalan (1-5); 6 = semua selesai; 0 = batal
function langkah(p: Pesanan) {
  if (p.status === "menunggu") return 2;
  if (p.status !== "dibayar") return 0;
  if (p.status_kirim === "diproses") return 3;
  if (p.status_kirim === "diterima") return 6;
  return 4;
}

const STATUS_TEKS: Record<string, string> = {
  menunggu: "Belum dibayar",
  diproses: "Dikemas",
  diserahkan: "Diserahkan ke kurir",
  dalam_perjalanan: "Dalam perjalanan",
  diterima: "Selesai",
  gagal: "Pembayaran gagal",
  kadaluarsa: "Kedaluwarsa",
  dibatalkan: "Dibatalkan",
};
const statusTeks = (p: Pesanan) => STATUS_TEKS[p.status === "dibayar" ? p.status_kirim : p.status];

function sisaTeks(ms: number) {
  const m = Math.max(0, Math.floor(ms / 60000));
  return `${Math.floor(m / 60)} jam ${m % 60} menit`;
}

export default function PesananPage() {
  const router = useRouter();
  const detailRef = useRef<HTMLElement>(null);
  const [list, setList] = useState<Pesanan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("semua");
  const [pilih, setPilih] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [tersalin, setTersalin] = useState(false);
  const [halaman, setHalaman] = useState(1);

  const muat = useCallback(async () => {
    try {
      const res = await fetch("/api/pesanan/saya", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/masuk");
        return;
      }
      if (!res.ok) throw new Error();
      const data: Pesanan[] = (await res.json()).pesanan ?? [];
      data.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
      setList(data);
      setError("");
      setPilih((cur) => {
        if (cur && data.some((p) => p.order_id === cur)) return cur;
        const fromUrl = new URLSearchParams(window.location.search).get("order");
        if (fromUrl && data.some((p) => p.order_id === fromUrl)) return fromUrl;
        return null;
      });
    } catch {
      setError("Pesanan gagal dimuat. Muat ulang halaman ini.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab") as Tab | null;
    if (t && TABS.some((x) => x.key === t)) setTab(t);
    muat();
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [muat]);

  const hitung = useMemo(() => {
    const c: Record<Tab, number> = { semua: list.length, bayar: 0, berjalan: 0, selesai: 0, batal: 0 };
    for (const p of list) c[kategori(p)]++;
    return c;
  }, [list]);

  const tersaring = useMemo(
    () => (tab === "semua" ? list : list.filter((p) => kategori(p) === tab)),
    [list, tab]
  );
  const o = list.find((p) => p.order_id === pilih) ?? null;
  const totalHal = Math.max(1, Math.ceil(tersaring.length / PER_HALAMAN));
  const hal = Math.min(halaman, totalHal);

  function pilihPesanan(id: string) {
    setPilih(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function sinkron(orderId: string) {
    await fetch("/api/pesanan/sinkron", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId }),
    }).catch(() => {});
    await muat();
    window.dispatchEvent(new Event("cart-updated"));
  }

  async function periksa(id: string) {
    setBusy(true);
    await sinkron(id);
    setBusy(false);
  }

  async function batalkan(id: string) {
    if (busy || !confirm("Batalkan tagihan ini? Pesanan tidak bisa dibayar lagi.")) return;
    setBusy(true);
    try {
      const res = await fetch("/api/pesanan/batal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: id }),
      });
      if (!res.ok) alert((await res.json().catch(() => ({}))).message || "Tagihan gagal dibatalkan");
      await muat();
    } finally {
      setBusy(false);
    }
  }

  async function bayar(id: string) {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/pesanan/token?order=${encodeURIComponent(id)}`, { cache: "no-store" });
      if (res.status === 401) {
        router.push("/masuk");
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        alert(json.message || "Pembayaran gagal dibuka");
        return;
      }
      if (!window.snap) {
        alert("Midtrans belum siap. Muat ulang halaman ini.");
        return;
      }
      window.snap.pay(json.token, {
        onSuccess: () => sinkron(id),
        onPending: () => sinkron(id),
        onError: () => alert("Pembayaran gagal."),
        onClose: () => {},
      });
    } catch {
      alert("Koneksi bermasalah, coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  function salin(resi: string) {
    navigator.clipboard.writeText(resi).then(() => {
      setTersalin(true);
      setTimeout(() => setTersalin(false), 1500);
    });
  }

  const level = o ? langkah(o) : 0;
  const sisa = o ? new Date(o.created_at).getTime() + BATAS_MS - now : 0;
  const habis = sisa <= 0;
  const subtitle = (no: number) => {
    if (!o) return "";
    if (no === 1) return tgl(o.created_at);
    if (no === 2) return o.status === "menunggu" ? (habis ? "Waktu habis" : `Sisa ${sisaTeks(sisa)}`) : o.paid_at ? tgl(o.paid_at) : "";
    if (no === 4 && level >= 4) return o.status_kirim === "dalam_perjalanan" ? "Dalam perjalanan" : o.status_kirim === "diserahkan" ? "Diserahkan ke kurir" : "";
    return "";
  };

  return (
    <>
      <Script
        src="https://app.sandbox.midtrans.com/snap/snap.js"
        data-client-key={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY}
        strategy="lazyOnload"
      />

      <main className={layout.wrapper}>
        <Sprofile />

        <section className={styles.content}>
          <header className={styles.pageHead}>
            <span className={styles.eyebrow}>Pesanan Akun</span>
            <h1 className={styles.title}>Pesanan Saya</h1>
            <p className={styles.lead}>Pantau tagihan, paket, dan riwayat belanjamu di sini.</p>
          </header>

          {loading && <p className={styles.state}>Memuat pesanan...</p>}
          {!loading && error && <p className={styles.state}>{error}</p>}

          {!loading && !error && list.length === 0 && (
            <div className={styles.state}>
              <p>Kamu belum punya pesanan.</p>
              <Link href="/katalog" className={styles.btnPrimary}>
                Mulai belanja
              </Link>
            </div>
          )}

          {!loading && !error && list.length > 0 && (
            <div>
              {/* ===== Daftar pesanan ===== */}
              {!o && (
              <div className={styles.side}>
                {hitung.bayar > 0 && (
                  <div className={styles.banner}>
                    <span>
                      Kamu punya <strong>{hitung.bayar} tagihan</strong> yang belum dibayar.
                    </span>
                    <button
                      className={styles.btnPrimary}
                      onClick={() => {
                        setTab("bayar");
                        setHalaman(1);
                      }}
                    >
                      Lihat tagihan
                    </button>
                  </div>
                )}
                <div className={styles.tabs} role="tablist">
                  {TABS.map((t) => (
                    <button
                      key={t.key}
                      role="tab"
                      aria-selected={tab === t.key}
                      className={`${styles.tab} ${tab === t.key ? styles.tabOn : ""}`}
                      onClick={() => {
                        setTab(t.key);
                        setHalaman(1);
                      }}
                    >
                      {t.label}
                      <span className={`${styles.count} ${t.key === "bayar" && hitung.bayar > 0 ? styles.countAlert : ""}`}>
                        {hitung[t.key]}
                      </span>
                    </button>
                  ))}
                </div>

                <div className={styles.tableWrap}>
                  <table className={styles.tbl}>
                    <thead>
                      <tr>
                        <th>Tanggal</th>
                        <th>Pesanan</th>
                        <th className={styles.num}>Total</th>
                        <th>Status</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {tersaring.length === 0 && (
                        <tr>
                          <td colSpan={5} className={styles.rowEmpty}>Tidak ada pesanan di sini.</td>
                        </tr>
                      )}
                      {tersaring.slice((hal - 1) * PER_HALAMAN, hal * PER_HALAMAN).map((p) => {
                        const kat = kategori(p);
                        const sisaP = new Date(p.created_at).getTime() + BATAS_MS - now;
                        return (
                          <tr key={p.order_id}>
                            <td data-label="Tanggal" className={styles.nowrap}>{tgl(p.created_at)}</td>
                            <td data-label="Pesanan" className={styles.prod}>
                              <div className={styles.prodWrap}>
                                <span className={styles.prodText}>
                                  <strong>
                                    {p.items[0]?.nama ?? "Pesanan"}
                                    {p.items.length > 1 && ` dan ${p.items.length - 1} lainnya`}
                                  </strong>
                                  <small>{p.order_id}</small>
                                </span>
                              </div>
                            </td>
                            <td data-label="Total" className={`${styles.num} ${styles.nowrap}`}>{rupiah(p.total)}</td>
                            <td data-label="Status">
                              <span className={`${styles.badge} ${styles["b_" + kat]}`}>
                                {statusTeks(p)}
                              </span>
                              {kat === "bayar" && (
                                <small className={styles.sisa}>
                                  {sisaP <= 0 ? "Waktu habis" : `Sisa ${sisaTeks(sisaP)}`}
                                </small>
                              )}
                            </td>
                            <td className={styles.aksi}>
                              <button className={styles.btnOutline} onClick={() => pilihPesanan(p.order_id)}>
                                Detail
                              </button>
                              {kat === "bayar" && sisaP > 0 && (
                                <button className={styles.btnPrimary} disabled={busy} onClick={() => bayar(p.order_id)}>
                                  Bayar
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {tersaring.length > 0 && (<div className={styles.pagerWrap}>
                  <span className={styles.pagerInfo}>
                    Menampilkan {(hal - 1) * PER_HALAMAN + 1}-{Math.min(hal * PER_HALAMAN, tersaring.length)} dari {tersaring.length} pesanan
                  </span>
                  {totalHal > 1 && (
                    <nav className={styles.pager} aria-label="Halaman pesanan">
                      <button disabled={hal === 1} onClick={() => setHalaman(hal - 1)}>
                        Sebelumnya
                      </button>
                      {Array.from({ length: totalHal }, (_, i) => i + 1).map((n) => (
                        <button
                          key={n}
                          className={n === hal ? styles.pageOn : ""}
                          aria-current={n === hal ? "page" : undefined}
                          onClick={() => setHalaman(n)}
                        >
                          {n}
                        </button>
                      ))}
                      <button disabled={hal === totalHal} onClick={() => setHalaman(hal + 1)}>
                        Selanjutnya
                      </button>
                    </nav>
                  )}
                </div>)}
              </div>
              )}

              {/* ===== Detail pesanan ===== */}
              {o && (
                <article className={styles.detail} ref={detailRef}>
                  <button className={styles.back} onClick={() => setPilih(null)}>
                    ← Kembali ke daftar pesanan
                  </button>
                  <header className={styles.dHead}>
                    <div>
                      <h2 className={styles.dTitle}>Detail Pesanan</h2>
                      <p className={styles.orderNo}>{o.order_id}</p>
                      <p className={styles.muted}>Dipesan {tgl(o.created_at)}</p>
                    </div>
                    <span className={`${styles.badge} ${styles["b_" + kategori(o)]}`}>{statusTeks(o)}</span>
                  </header>

                  {level > 0 ? (
                    <ol className={styles.stepper}>
                      {STEPS.map((s, i) => {
                        const no = i + 1;
                        const st = no < level ? "done" : no === level ? "now" : "next";
                        return (
                          <li key={s} className={`${styles.step} ${styles["s_" + st]}`}>
                            <span className={styles.circle}>{st === "done" ? "✓" : ""}</span>
                            <span className={styles.stepName}>{s}</span>
                            <span className={styles.stepSub}>{subtitle(no)}</span>
                          </li>
                        );
                      })}
                    </ol>
                  ) : (
                    <p className={styles.cancelNote}>
                      Pesanan ini {statusTeks(o).toLowerCase()}. Tidak ada pengiriman untuk pesanan ini.
                    </p>
                  )}

                  <div className={styles.fields}>
                    <div className={styles.field}>
                      <span>Kurir</span>
                      <p>{o.kurir || "-"}</p>
                    </div>
                    <div className={styles.field}>
                      <span>Nomor resi</span>
                      <p>
                        {o.resi ? (
                          <>
                            {o.resi}{" "}
                            <button className={styles.linkBtn} onClick={() => salin(o.resi!)}>
                              {tersalin ? "Tersalin" : "Salin"}
                            </button>
                          </>
                        ) : o.status === "dibayar" ? (
                          <em>Diisi setelah paket diserahkan ke kurir</em>
                        ) : (
                          "-"
                        )}
                      </p>
                    </div>
                    <div className={styles.field}>
                      <span>Penerima</span>
                      <p>
                        {o.nama_penerima || "-"}
                        {o.telepon && ` (${o.telepon})`}
                      </p>
                    </div>
                    <div className={styles.field}>
                      <span>Pembayaran</span>
                      <p>
                        {o.status === "dibayar"
                          ? `Lunas${o.metode_bayar ? ` via ${o.metode_bayar.replace(/_/g, " ").toUpperCase()}` : ""}`
                          : statusTeks(o)}
                      </p>
                    </div>
                    <div className={`${styles.field} ${styles.full}`}>
                      <span>Alamat tujuan</span>
                      <p>{o.alamat || "-"}</p>
                    </div>
                  </div>

                  <h3 className={styles.sub}>Barang dipesan</h3>
                  <div className={styles.table}>
                    <div className={`${styles.tr} ${styles.th}`}>
                      <span>Produk</span>
                      <span>Jumlah</span>
                      {o.items.some((i) => i.harga != null) && <span>Harga</span>}
                    </div>
                    {o.items.map((i, idx) => (
                      <div className={styles.tr} key={idx}>
                        <span>
                          <strong>{i.nama}</strong>
                          {opsi(i) && <small>{opsi(i)}</small>}
                        </span>
                        <span>{i.jumlah}</span>
                        {o.items.some((x) => x.harga != null) && (
                          <span>{i.harga != null ? rupiah(i.harga * i.jumlah) : "-"}</span>
                        )}
                      </div>
                    ))}
                  </div>

                  <dl className={styles.totals}>
                    {o.subtotal != null && (
                      <div>
                        <dt>Subtotal</dt>
                        <dd>{rupiah(o.subtotal)}</dd>
                      </div>
                    )}
                    {o.ongkir != null && (
                      <div>
                        <dt>Ongkos kirim</dt>
                        <dd>{rupiah(o.ongkir)}</dd>
                      </div>
                    )}
                    <div className={styles.grand}>
                      <dt>Total</dt>
                      <dd>{rupiah(o.total)}</dd>
                    </div>
                  </dl>

                  <div className={styles.actions}>
                    {o.status === "menunggu" && (
                      <>
                        <button className={styles.btnText} disabled={busy} onClick={() => batalkan(o.order_id)}>
                          Batalkan
                        </button>
                        <button className={styles.btnOutline} disabled={busy} onClick={() => periksa(o.order_id)}>
                          Periksa status
                        </button>
                        <button className={styles.btnPrimary} disabled={habis || busy} onClick={() => bayar(o.order_id)}>
                          {habis ? "Kedaluwarsa" : busy ? "Memproses..." : `Bayar ${rupiah(o.total)}`}
                        </button>
                      </>
                    )}
                    {o.status === "dibayar" && (
                      <>
                        {WA_NUMBER && o.status_kirim !== "diterima" && (
                          <a
                            className={styles.btnOutline}
                            target="_blank"
                            rel="noreferrer"
                            href={`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(`Halo, saya ingin menanyakan pesanan ${o.order_id}`)}`}
                          >
                            Hubungi CS
                          </a>
                        )}
                        <Link href={`/berhasil?order=${encodeURIComponent(o.order_id)}`} className={styles.btnOutline}>
                          Lihat struk
                        </Link>
                      </>
                    )}
                    {kategori(o) !== "bayar" && kategori(o) !== "berjalan" && o.items[0]?.produk_id != null && (
                      <Link href={`/katalog/${o.items[0].produk_id}`} className={styles.btnPrimary}>
                        Beli lagi
                      </Link>
                    )}
                  </div>
                </article>
              )}
            </div>
          )}
        </section>
      </main>
    </>
  );
}