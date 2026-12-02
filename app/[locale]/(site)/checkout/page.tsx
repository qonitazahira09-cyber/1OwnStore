"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import { Link, useRouter } from "@/i18n/routing";
import styles from "./checkout.module.css";

declare global {
  interface Window {
    snap: any;
  }
}

type Item = {
  id: number;
  produkId: number;
  nama: string;
  gambar: string;
  varian: string;
  ukuran: string;
  jumlah: number;
  harga: number;
  subtotal: number;
  stok: number;
};

type CheckoutData = {
  items: Item[];
  subtotal: number;
  ongkir: number;
  biayaGaransi: number;
  total: number;
};

type Tujuan = { id: number; label: string };
type Opsi = { kode: string; nama: string; layanan: string; deskripsi: string; biaya: number; etd: string };
type Alamat = {
  id: number;
  label: string;
  receiver: string;
  phone: string;
  fullAddress: string;
  tujuanId: number | null;
  tujuanLabel: string;
  isPrimary: boolean;
};

const rupiah = (n: number) => "Rp " + n.toLocaleString("id-ID");
const kunciOpsi = (o: Opsi) => `${o.kode}|${o.layanan}`;

export default function CheckoutPage() {
  const router = useRouter();
  const [data, setData] = useState<CheckoutData | null>(null);
  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [paying, setPaying] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [alamat, setAlamat] = useState("");
  const [catatan, setCatatan] = useState("");

  // kupon
  const [kodeKupon, setKodeKupon] = useState("");
  const [kupon, setKupon] = useState<{ kode: string; potongan: number; persen: number } | null>(null);
  const [kuponMsg, setKuponMsg] = useState("");
  const [cekKupon, setCekKupon] = useState(false);

  // ongkir
  const [cariQ, setCariQ] = useState("");
  const [hasilCari, setHasilCari] = useState<Tujuan[]>([]);
  const [mencari, setMencari] = useState(false);
  const [tujuan, setTujuan] = useState<Tujuan | null>(null);
  const [opsi, setOpsi] = useState<Opsi[]>([]);
  const [pilihKey, setPilihKey] = useState("");
  const [memuatTarif, setMemuatTarif] = useState(false);
  const [tarifErr, setTarifErr] = useState("");
  const [alamatList, setAlamatList] = useState<Alamat[] | null>(null);
const [alamatId, setAlamatId] = useState<number | "baru" | null>(null);
const [alamatSiap, setAlamatSiap] = useState(false);

  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get("items") ?? "";

    if (!raw) {
      setPageError("Belum ada produk yang dipilih.");
      setPageLoading(false);
      return;
    }

    (async () => {
      try {
        const res = await fetch(`/api/checkout?items=${encodeURIComponent(raw)}`, {
          cache: "no-store",
        });
        if (res.status === 401) {
          router.push("/masuk");
          return;
        }
        const json = await res.json();
        if (!res.ok) {
          setPageError(json.message || "Gagal memuat checkout.");
          return;
        }
        setData(json);
      } catch {
        setPageError("Koneksi bermasalah, coba muat ulang.");
      } finally {
        setPageLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cari tujuan (tunggu 400 ms setelah berhenti mengetik)
  useEffect(() => {
    if (tujuan || cariQ.trim().length < 3) {
      setHasilCari([]);
      return;
    }
    const t = setTimeout(async () => {
      setMencari(true);
      try {
        const res = await fetch(`/api/ongkir/cari?q=${encodeURIComponent(cariQ.trim())}`, {
          cache: "no-store",
        });
        if (res.status === 401) {
          router.push("/masuk");
          return;
        }
        const j = await res.json();
        setHasilCari(res.ok ? j.hasil ?? [] : []);
      } catch {
        setHasilCari([]);
      } finally {
        setMencari(false);
      }
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cariQ, tujuan]);

useEffect(() => {
  fetch("/api/user/alamat", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : []))
    .then((d) => setAlamatList(Array.isArray(d) ? d : []))
    .catch(() => setAlamatList([]));
}, []);

useEffect(() => {
  if (!data || alamatList === null || alamatSiap) return;
  setAlamatSiap(true);
  const utama = alamatList.find((a) => a.isPrimary) ?? alamatList[0];
  if (utama) pakaiAlamat(utama);
  else setAlamatId("baru");
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [data, alamatList]);

  async function pilihTujuan(t: Tujuan) {
    if (!data) return;
    setTujuan(t);
    setCariQ(t.label);
    setHasilCari([]);
    setOpsi([]);
    setPilihKey("");
    setTarifErr("");
    setMemuatTarif(true);
    try {
      const res = await fetch("/api/ongkir/tarif", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: data.items.map((i) => i.id), tujuan: t.id }),
      });
      if (res.status === 401) {
        router.push("/masuk");
        return;
      }
      const j = await res.json();
      if (!res.ok) {
        setTarifErr(j.message || "Gagal menghitung ongkir");
        return;
      }
      if (!j.opsi || j.opsi.length === 0) {
        setTarifErr("Tidak ada layanan kurir untuk tujuan ini.");
        return;
      }
      setOpsi(j.opsi);
      setPilihKey(kunciOpsi(j.opsi[0])); // termurah dipilih dulu
    } catch {
      setTarifErr("Koneksi bermasalah, coba lagi.");
    } finally {
      setMemuatTarif(false);
    }
  }

  function gantiTujuan() {
    setTujuan(null);
    setCariQ("");
    setOpsi([]);
    setPilihKey("");
    setTarifErr("");
  }

  function pakaiAlamat(a: Alamat) {
  setAlamatId(a.id);
  setName(a.receiver);
  setPhone(a.phone);
  setAlamat(a.fullAddress);
  if (a.tujuanId) pilihTujuan({ id: a.tujuanId, label: a.tujuanLabel });
  else gantiTujuan();
}

function pakaiBaru() {
  setAlamatId("baru");
  setName("");
  setPhone("");
  setAlamat("");
  gantiTujuan();
}

const terpilih =
  typeof alamatId === "number" ? alamatList?.find((a) => a.id === alamatId) ?? null : null;
const manual = !terpilih;

  async function terapkanKupon() {
    if (!data || !kodeKupon.trim()) return;
    setCekKupon(true);
    setKuponMsg("");
    try {
      const res = await fetch("/api/kupon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kode: kodeKupon, items: data.items.map((i) => i.id) }),
      });
      const j = await res.json();
      if (res.status === 401) {
        router.push("/masuk");
        return;
      }
      if (!res.ok || !j.ok) {
        setKupon(null);
        setKuponMsg(j.pesan || j.message || "Kupon tidak valid");
        return;
      }
      setKupon({ kode: j.kode, potongan: j.potongan, persen: j.persen });
    } catch {
      setKuponMsg("Koneksi bermasalah, coba lagi.");
    } finally {
      setCekKupon(false);
    }
  }

  function lepasKupon() {
    setKupon(null);
    setKodeKupon("");
    setKuponMsg("");
  }

  // ===== Peringatan stok (dihitung per produk) =====
  const itemsCo = data?.items ?? [];
  const perProduk = new Map<number, number>();
  for (const i of itemsCo) {
    perProduk.set(i.produkId, (perProduk.get(i.produkId) ?? 0) + i.jumlah);
  }
  function masalahStok(i: Item): string | null {
    if (i.stok <= 0) return "Stok habis";
    if ((perProduk.get(i.produkId) ?? i.jumlah) > i.stok) return `Stok tersisa ${i.stok}`;
    return null;
  }
  const adaMasalah = itemsCo.some((i) => masalahStok(i) !== null);

  // ===== Total (tampilan saja; server menghitung ulang) =====
  const pilih = opsi.find((o) => kunciOpsi(o) === pilihKey) ?? null;
  const ongkir = pilih?.biaya ?? 0;
  const totalAkhir = data ? data.subtotal + data.biayaGaransi - (kupon?.potongan ?? 0) + ongkir : 0;

  const handlePayment = async () => {
    if (!data || data.items.length === 0) return;
    if (!name.trim() || !phone.trim()) {
      alert("Nama dan nomor telepon wajib diisi.");
      return;
    }
    if (!tujuan || !pilih) {
      alert("Pilih tujuan pengiriman dan kurir dulu.");
      return;
    }

    setPaying(true);
    try {
      const response = await fetch("/api/tokenizer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: data.items.map((i) => i.id),
          kupon: kupon?.kode,
          tujuan: tujuan.id,
          tujuanLabel: tujuan.label,
          kurir: pilih.kode,
          layanan: pilih.layanan,
          alamat,
          catatan,
          customerDetails: { first_name: name, phone },
        }),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Gagal membuat token transaksi");

      if (!window.snap) {
        alert("Midtrans SDK belum siap, coba refresh halaman.");
        return;
      }

      const orderId: string = result.orderId;

      const sinkron = async () => {
        try {
          await fetch("/api/pesanan/sinkron", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId }),
          });
        } catch {
          /* diabaikan; webhook tetap jalan */
        }
      };

      window.snap.pay(result.token, {
        onSuccess: async () => {
          await sinkron();
          router.push(`/berhasil?order=${orderId}`);
        },
        onPending: async () => {
          await sinkron();
          alert("Menunggu pembayaran! ⏳ Selesaikan pembayaran sesuai instruksi.");
        },
        onError: () => alert("Pembayaran gagal! ❌"),
        onClose: () => alert("Kamu menutup pop-up sebelum menyelesaikan pembayaran."),
      });
    } catch (err: any) {
      alert("Terjadi kesalahan: " + err.message);
      console.error(err);
    } finally {
      setPaying(false);
    }
  };

  return (
    <>
      <Script
        src="https://app.sandbox.midtrans.com/snap/snap.js"
        data-client-key={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY}
        strategy="lazyOnload"
      />

      <main className={styles.wrapper}>
        <div className={styles.breadcrumb}>
          
        </div>

        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h1 className={styles.title}>
                Checkout
                <span className={`${styles.pill} ${styles.pillPink}`}>🔒 SSL Terenkripsi</span>
              </h1>
              <p className={styles.subtitle}>
                Selesaikan rincian pesanan dan konfirmasi checkout aman Anda.
              </p>
            </div>
            {data && (
              <span className={`${styles.pill} ${styles.pillGray}`}>
                {data.items.length} Produk Khas
              </span>
            )}
          </div>

          {pageLoading && <p className={styles.state}>Memuat pesanan...</p>}

          {!pageLoading && pageError && (
            <div className={styles.state}>
              <p>{pageError}</p>
              <Link href="/cart" className={styles.link}>← Kembali ke keranjang</Link>
            </div>
          )}

          {!pageLoading && data && (
            <>
              {/* Ringkasan produk */}
              <div className={styles.section}>
                <div className={styles.sectionHead}>
                  <span className={styles.label}>Ringkasan Produk Belanja</span>
                  <Link href="/cart" className={styles.link}>Ubah di keranjang</Link>
                </div>

                {data.items.map((p) => (
                  <div key={p.id} className={styles.productRow}>
                    <div className={styles.productIcon}>
                      <img src={p.gambar} alt={p.nama} className={styles.productImg} />
                    </div>
                    <div className={styles.productInfo}>
                      <div className={styles.productName}>{p.nama}</div>
                      <div className={styles.productDesc}>
                        {[p.varian, p.ukuran].filter(Boolean).join(" • ") || "-"}
                      </div>
                      {masalahStok(p) && (
                        <div className={styles.stockWarn}>{masalahStok(p)}, ubah di keranjang</div>
                      )}
                      <div className={styles.productPrice}>
                        {rupiah(p.harga)} × {p.jumlah}
                      </div>
                    </div>
                    <div className={styles.lineTotal}>{rupiah(p.subtotal)}</div>
                  </div>
                ))}
              </div>

              {/* Data penerima */}
              {/* Data penerima */}
<div className={styles.section}>
  <div className={styles.sectionHead}>
    <span className={styles.label}>Data Penerima &amp; Pengiriman</span>
    <Link href="/profile/biodataProfile" className={styles.link}>Kelola alamat</Link>
  </div>

  {alamatList && alamatList.length > 0 && (
    <div style={{ display: "grid", gap: 10, marginBottom: 14 }}>
      {alamatList.map((a) => (
        <label
          key={a.id}
          className={`${styles.courierBox} ${alamatId === a.id ? styles.courierActive : ""}`}
          style={{ display: "block", cursor: "pointer" }}
        >
          <div className={styles.courierTop}>
            <input type="radio" name="alamat" checked={alamatId === a.id} onChange={() => pakaiAlamat(a)} />
            <div className={styles.courierInfo}>
              <div className={styles.courierName}>
                {a.label}{a.isPrimary && " • Utama"}
              </div>
              <div className={styles.courierDesc}>
                {a.receiver}{a.phone && ` (${a.phone})`}
                <br />
                {a.fullAddress}{a.tujuanLabel && `, ${a.tujuanLabel}`}
              </div>
            </div>
          </div>
        </label>
      ))}
      <label
        className={`${styles.courierBox} ${alamatId === "baru" ? styles.courierActive : ""}`}
        style={{ display: "block", cursor: "pointer" }}
      >
        <div className={styles.courierTop}>
          <input type="radio" name="alamat" checked={alamatId === "baru"} onChange={pakaiBaru} />
          <div className={styles.courierInfo}>
            <div className={styles.courierName}>Kirim ke alamat lain</div>
          </div>
        </div>
      </label>
    </div>
  )}

  <div className={styles.formGrid}>
    {manual && (
      <div className={styles.field}>
        <label htmlFor="nama">Nama Penerima</label>
        <input id="nama" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
    )}
    {(manual || !terpilih?.phone) && (
      <div className={styles.field}>
        <label htmlFor="wa">Nomor WhatsApp / Telepon</label>
        <input id="wa" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </div>
    )}

    {(manual || !terpilih?.tujuanId) && (
      <div className={`${styles.field} ${styles.full}`}>
        <label htmlFor="tujuan">Kecamatan / Kelurahan Tujuan</label>
        <input
          id="tujuan"
          value={cariQ}
          onChange={(e) => {
            if (tujuan) gantiTujuan();
            setCariQ(e.target.value);
          }}
          placeholder="Ketik minimal 3 huruf, mis. Sukolilo"
          autoComplete="off"
        />
        {mencari && <small className={styles.hint}>Mencari...</small>}
        {hasilCari.length > 0 && (
          <ul className={styles.suggest}>
            {hasilCari.map((h) => (
              <li key={h.id}>
                <button type="button" onClick={() => pilihTujuan(h)}>{h.label}</button>
              </li>
            ))}
          </ul>
        )}
        {tujuan && (
          <small className={styles.hint}>
            ✓ Tujuan dipilih.{" "}
            <button type="button" className={styles.linkBtn} onClick={gantiTujuan}>Ganti</button>
          </small>
        )}
      </div>
    )}

    {manual && (
      <div className={`${styles.field} ${styles.full}`}>
        <label htmlFor="alamat">Detail Alamat (jalan, nomor, RT/RW)</label>
        <input
          id="alamat"
          value={alamat}
          onChange={(e) => setAlamat(e.target.value)}
          placeholder="Contoh: Jl. Ijen No. 45, RT 02 / RW 04"
        />
      </div>
    )}

    <div className={`${styles.field} ${styles.full}`}>
      <label htmlFor="catatan">Catatan Pengemasan (Opsional)</label>
      <input
        id="catatan"
        value={catatan}
        onChange={(e) => setCatatan(e.target.value)}
        placeholder="Contoh: Titip di resepsionis hotel / kardus tebal"
      />
    </div>
  </div>
</div>

              {/* Kurir */}
              <div className={styles.section}>
                <div className={styles.sectionHead}>
                  <span className={styles.label}>Pilihan Jasa Kurir &amp; Ekspedisi</span>
                  <span className={`${styles.pill} ${styles.pillGreen}`}>Jaminan Garansi Anti Remuk</span>
                </div>

                {!tujuan && <p className={styles.hint}>Pilih kecamatan / kelurahan tujuan untuk melihat ongkir.</p>}
                {memuatTarif && <p className={styles.hint}>Menghitung ongkir...</p>}
                {tarifErr && <p className={styles.couponError}>{tarifErr}</p>}

                {opsi.map((o) => (
                  <label
                    key={kunciOpsi(o)}
                    className={`${styles.courierBox} ${pilihKey === kunciOpsi(o) ? styles.courierActive : ""}`}
                    style={{ display: "block", cursor: "pointer", marginBottom: 10 }}
                  >
                    <div className={styles.courierTop}>
                      <input
                        type="radio"
                        name="kurir"
                        checked={pilihKey === kunciOpsi(o)}
                        onChange={() => setPilihKey(kunciOpsi(o))}
                      />
                      <div className={styles.courierInfo}>
                        <div className={styles.courierName}>
                          {o.nama} {o.layanan}
                        </div>
                        <div className={styles.courierDesc}>
                          {o.deskripsi}
                          {o.etd && ` • Estimasi ${o.etd}`}
                        </div>
                      </div>
                      <div className={styles.courierRight}>
                        <div className={styles.courierPrice}>{rupiah(o.biaya)}</div>
                      </div>
                    </div>
                  </label>
                ))}
              </div>

              {/* Kupon */}
              <div className={styles.section}>
                <div className={styles.sectionHead}>
                  <span className={styles.label}>Kupon / Voucher Toko</span>
                </div>
                <div className={styles.couponRow}>
                  <input
                    value={kodeKupon}
                    onChange={(e) => setKodeKupon(e.target.value.toUpperCase())}
                    placeholder="Masukkan kode kupon"
                    disabled={!!kupon}
                  />
                  {kupon ? (
                    <button className={styles.applyBtn} onClick={lepasKupon}>Lepas</button>
                  ) : (
                    <button className={styles.applyBtn} onClick={terapkanKupon} disabled={cekKupon}>
                      {cekKupon ? "Memeriksa..." : "Terapkan"}
                    </button>
                  )}
                </div>
                {kupon && (
                  <div className={styles.couponSuccess}>
                    ✓ Kupon <strong>{kupon.kode}</strong> aktif: diskon {kupon.persen}% (hemat {rupiah(kupon.potongan)})
                  </div>
                )}
                {kuponMsg && <div className={styles.couponError}>{kuponMsg}</div>}
              </div>

              {/* Ringkasan harga */}
              <div className={styles.priceList}>
                <div className={styles.priceRow}>
                  <span>Subtotal Produk ({data.items.length} item)</span>
                  <span className={styles.value}>{rupiah(data.subtotal)}</span>
                </div>
                <div className={styles.priceRow}>
                  <span>Ongkos Kirim{pilih ? ` (${pilih.nama} ${pilih.layanan})` : ""}</span>
                  <span className={styles.value}>{pilih ? rupiah(ongkir) : "Pilih kurir dulu"}</span>
                </div>
                {kupon && (
                  <div className={`${styles.priceRow} ${styles.discount}`}>
                    <span>Potongan Kupon ({kupon.kode})</span>
                    <span className={styles.value}>-{rupiah(kupon.potongan)}</span>
                  </div>
                )}
                <div className={`${styles.priceRow} ${styles.free}`}>
                  <span>Biaya Kardus &amp; Safety Bubble Wrap</span>
                  <span className={styles.value}>Rp 0 (Gratis Toko)</span>
                </div>
                <div className={styles.priceRow}>
                  <span>Garansi Kesegaran Produk Khas Batu</span>
                  <span className={styles.value}>{rupiah(data.biayaGaransi)}</span>
                </div>
              </div>

              <div className={styles.totalBox}>
                <div>
                  <div className={styles.totalLabel}>Total Tagihan:</div>
                  <div className={styles.totalPrice}>{rupiah(totalAkhir)}</div>
                </div>
              </div>

              <button
                className={styles.checkoutBtn}
                onClick={handlePayment}
                disabled={paying || adaMasalah || !pilih}
              >
                {paying
                  ? "Memproses..."
                  : adaMasalah
                  ? "Stok tidak cukup"
                  : !pilih
                  ? "Pilih tujuan & kurir dulu"
                  : "Buat Pesanan"}
              </button>

              <div className={styles.guarantee}>
                <div className={styles.strong}></div>
                <p>
                  
                </p>
              </div>
            </>
          )}
        </div>
      </main>
    </>
  );
}