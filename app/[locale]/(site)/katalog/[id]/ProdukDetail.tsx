"use client";

// app/[locale]/katalog/[id]/ProdukDetail.tsx
import { useCallback, useEffect, useState } from "react";
import { Link, useRouter } from "@/i18n/routing";
import Image from "next/image";
import type { ProductDetailData } from "@/lib/produk";
import "../../produk/produk.css";

const FEEDBACK_MAP: Record<number, string> = {
  1: "Butuh Perbaikan",
  2: "Cukup Oke",
  3: "Lumayan Enak",
  4: "Enak Banget!",
  5: "Sempurna & Nagih!",
};

// Harus sama persis dengan daftar di app/api/ulasan/route.ts
const REVIEW_KEYWORD_CHIPS = [
  "Renyah Maksimal",
  "Rasa Otentik Batu",
  "Cocok Buat Buah Tangan",
  "Manis–Asam Seimbang",
];

type Ulasan = {
  id: number | string;
  nama: string;
  rating: number;
  chips: string[];
  teks: string;
  varian: string;
  waktu: string;
  milikku: boolean;
};

type Ringkasan = {
  rata: number;
  jumlah: number;
  terjual: number;
  puas: number;
  sebaran: { star: number; percent: number }[];
};

type Alasan = "belum_login" | "belum_beli" | "sudah" | null;

type IsiPaketItem = {
  produkId: string;
  nama: string;
  thumbnail: string;
  jumlah: number;
};

const RINGKASAN_AWAL: Ringkasan = {
  rata: 0,
  jumlah: 0,
  terjual: 0,
  puas: 0,
  sebaran: [],
};

const bintang = (r: number) => {
  const rounded = Math.min(5, Math.max(0, Math.round(r)));
  return "★".repeat(rounded) + "☆".repeat(5 - rounded);
};

function waktuTeks(iso: string) {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (d <= 0) return "Hari ini";
  if (d === 1) return "Kemarin";
  if (d < 30) return `${d} hari lalu`;
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function ProdukDetail({ product }: { product: ProductDetailData }) {
  const router = useRouter();

  const [selectedImg, setSelectedImg] = useState(product.images[0]);
  const [selectedVariant, setSelectedVariant] = useState(product.variants[0]?.name || "");
  const [selectedSize, setSelectedSize] = useState(product.sizes[0]?.label || "");
  const [openAccIndex, setOpenAccIndex] = useState<number | null>(0);

  // ===== state ulasan modal =====
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [userRating, setUserRating] = useState(5);
  const [activeChips, setActiveChips] = useState<string[]>([]);
  const [teks, setTeks] = useState("");
  const [kirim, setKirim] = useState(false);
  const [ulasanErr, setUlasanErr] = useState("");

  // ===== state ulasan dari database =====
  const [ringkasan, setRingkasan] = useState<Ringkasan>(RINGKASAN_AWAL);
  const [ulasan, setUlasan] = useState<Ulasan[]>([]);
  const [totalUlasan, setTotalUlasan] = useState(0);
  const [alasan, setAlasan] = useState<Alasan>(null);
  const [urut, setUrut] = useState("relevan");
  const [halaman, setHalaman] = useState(1);
  const [muatUlasan, setMuatUlasan] = useState(true);
  const [isiPaket, setIsiPaket] = useState<IsiPaketItem[]>([]);

  useEffect(() => {
    if (product.tipe !== "paket") return;
    fetch(`/api/paket/${encodeURIComponent(String(product.id))}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j) setIsiPaket(j.isi ?? []);
      })
      .catch(() => {});
  }, [product.id, product.tipe]);

  useEffect(() => {
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  // ===== state keranjang =====
  const [adding, setAdding] = useState(false);
  const [cartMsg, setCartMsg] = useState("");
  const [cartOk, setCartOk] = useState(true);

  const habis = product.stock <= 0;
  const menipis = !habis && product.stock <= 5;

  const activeSize = product.sizes.find((s) => s.label === selectedSize);
  const priceNow =
    activeSize && activeSize.price > 0
      ? "Rp " + activeSize.price.toLocaleString("id-ID")
      : product.priceNow;

  const muat = useCallback(
    async (u: string, h: number) => {
      try {
        const res = await fetch(
          `/api/ulasan?produk=${encodeURIComponent(String(product.id))}&urut=${encodeURIComponent(u)}&halaman=${h}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const j = await res.json();
        setRingkasan(j.ringkasan ?? RINGKASAN_AWAL);
        setUlasan(j.ulasan ?? []);
        setTotalUlasan(j.total ?? 0);
        setAlasan(j.alasan ?? null);
      } catch {
        /* biarkan tampilan sebelumnya */
      } finally {
        setMuatUlasan(false);
      }
    },
    [product.id]
  );

  useEffect(() => {
    muat(urut, halaman);
  }, [muat, urut, halaman]);

  const toggleChip = (chip: string) =>
    setActiveChips((prev) =>
      prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip]
    );

  const handleOpenModal = () => {
    if (alasan === "belum_login") {
      router.push("/masuk");
      return;
    }
    setUlasanErr("");
    setIsModalOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    document.body.style.overflow = "";
  };

  async function kirimUlasan() {
    if (kirim) return;
    setKirim(true);
    setUlasanErr("");
    try {
      const parsedId = Number(product.id);
      const res = await fetch("/api/ulasan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          produkId: Number.isNaN(parsedId) ? product.id : parsedId,
          rating: userRating,
          chips: activeChips,
          teks,
        }),
      });
      if (res.status === 401) {
        document.body.style.overflow = "";
        router.push("/masuk");
        return;
      }
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUlasanErr(j.message || "Gagal mengirim ulasan");
        return;
      }
      handleCloseModal();
      setTeks("");
      setActiveChips([]);
      setUserRating(5);
      setUrut("terbaru");
      setHalaman(1);
      await muat("terbaru", 1);
    } catch {
      setUlasanErr("Koneksi bermasalah, coba lagi.");
    } finally {
      setKirim(false);
    }
  }

  async function hapusUlasan(id: number | string) {
    if (!confirm("Hapus ulasanmu?")) return;
    const res = await fetch(`/api/ulasan?id=${encodeURIComponent(String(id))}`, {
      method: "DELETE",
    });
    if (res.ok) await muat(urut, halaman);
  }

  // Satu fungsi untuk dua tombol:
  // langsung = true  -> tombol "Beli": tambah ke keranjang, lalu buka checkout hanya dengan item ini
  // langsung = false -> ikon keranjang: tambah ke keranjang saja
  async function tambahKeKeranjang(langsung: boolean) {
    if (adding) return;
    setAdding(true);
    setCartMsg("");
    try {
      const parsedId = Number(product.id);
      const res = await fetch("/api/keranjang", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          produkId: Number.isNaN(parsedId) ? product.id : parsedId,
          varian: selectedVariant,
          ukuran: selectedSize,
          jumlah: 1,
        }),
      });

      if (res.status === 401) {
        router.push("/masuk");
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCartOk(false);
        setCartMsg(data.message || "Gagal menambah ke keranjang");
        return;
      }

      window.dispatchEvent(new Event("cart-updated"));

      if (langsung) {
        if (data.id == null) {
          setCartOk(false);
          setCartMsg("Gagal membuka checkout, coba lagi");
          return;
        }
        router.push(`/checkout?items=${data.id}`);
        return;
      }

      setCartOk(true);
      setCartMsg("Ditambahkan ke keranjang ✓");
    } catch {
      setCartOk(false);
      setCartMsg("Koneksi bermasalah, coba lagi");
    } finally {
      setAdding(false);
    }
  }

  const adaUlasan = ringkasan.jumlah > 0;

  return (
    <main className="detail-page">
      <div className="section-container">
        <section className="product-panel">
          <div className="gallery-col">
            <div className="main-image">
              {product.badgeTagline && (
                <span className="image-badge">{product.badgeTagline}</span>
              )}
              {selectedImg && (
  <Image
    src={selectedImg}
    alt={product.title}
    width={500}
    height={500}
    style={{ width: "100%", height: "auto" }}
    priority
    unoptimized
  />
)}
            </div>
            <div className="thumb-strip">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`thumb ${selectedImg === img ? "active" : ""}`}
                  onClick={() => setSelectedImg(img)}
                >
                  <Image
  src={img}
  alt={`Thumbnail ${idx + 1}`}
  width={80}
  height={80}
  unoptimized
/>
                </button>
              ))}
            </div>
          </div>

          <div className="info-col">
            <h1>{product.title}</h1>

            <div className="rating-row">
              <span className="stars">
                {adaUlasan ? bintang(ringkasan.rata) : "☆☆☆☆☆"}
              </span>
              <span className="rating-score">
                {adaUlasan ? ringkasan.rata.toFixed(1) : "Baru"}
              </span>
              <a href="#reviewsPanel" className="rating-link">
                {ringkasan.jumlah} Ulasan
              </a>
              <span className="sep">|</span>
              <span className="sold">
                Terjual {ringkasan.terjual.toLocaleString("id-ID")}
              </span>
            </div>

            <div className="price-row">
              <span className="price-now">{priceNow}</span>
              {product.priceOld && (
                <span className="price-old">{product.priceOld}</span>
              )}
              {product.discount && (
                <span className="price-save">Hemat {product.discount}</span>
              )}
            </div>

            {product.variants.length > 0 && (
              <>
                <p className="option-label">
                  Varian Rasa: <span>{selectedVariant}</span>
                </p>
                <div className="variant-row">
                  {product.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      className={`variant-card ${
                        selectedVariant === v.name ? "active" : ""
                      }`}
                      onClick={() => setSelectedVariant(v.name)}
                    >
                      <span className="variant-icon">{v.icon}</span>
                      <span>
                        <strong>{v.label}</strong>
                        {v.desc && <small>{v.desc}</small>}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {product.sizes.length > 0 && (
              <>
                <div className="size-head">
                  <p className="option-label">
                    Ukuran Kemasan: <span>{selectedSize}</span>
                  </p>
                </div>
                <div className="size-row">
                  {product.sizes.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      className={`size-btn ${
                        selectedSize === s.label ? "active" : ""
                      }`}
                      onClick={() => setSelectedSize(s.label)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </>
            )}

            <div className="cta-row">
              {habis ? (
                <span
                  className="btn-add-cart btn-disabled"
                  aria-disabled="true"
                >
                  Stok Habis
                </span>
              ) : (
                <button
                  type="button"
                  className="btn-add-cart"
                  onClick={() => tambahKeKeranjang(true)}
                  disabled={adding}
                >
                  {adding ? "Memproses..." : "Beli"}
                </button>
              )}
              <button
                type="button"
                className="btn-cart-icon"
                aria-label="Tambah ke keranjang"
                onClick={() => tambahKeKeranjang(false)}
                disabled={adding || habis}
              >
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="9" cy="21" r="1" />
                  <circle cx="20" cy="21" r="1" />
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                </svg>
              </button>
            </div>

            {menipis && (
              <p className="stock-note">
                Stok tersisa {product.stock}, segera pesan!
              </p>
            )}

            {cartMsg && (
              <p
                className="cart-msg"
                style={{ color: cartOk ? "#2E9B57" : "#A32126" }}
              >
                {cartMsg}
              </p>
            )}
          </div>
        </section>

        {product.accordions.length > 0 && (
          <section className="info-panel">
            <div className="info-panel-head">
              <div>
                <span className="eyebrow">DETAIL INFORMASI</span>
                <h2>Informasi Produk &amp; Komposisi Alami</h2>
              </div>
            </div>

            <div className="accordion">
              {product.accordions.map((acc, index) => {
                const isOpen = openAccIndex === index;
                return (
                  <div
                    key={index}
                    className={`accordion-item ${isOpen ? "open" : ""}`}
                  >
                    <button
                      type="button"
                      className="accordion-head"
                      onClick={() => setOpenAccIndex(isOpen ? null : index)}
                    >
                      <span
                        className={`acc-num ${isOpen ? "acc-num-open" : ""}`}
                      >
                        {acc.num}
                      </span>
                      <span className="acc-title">{acc.title}</span>
                    </button>
                    {isOpen && (
                      <div className="accordion-body">
                        <p style={{ whiteSpace: "pre-line" }}>{acc.content}</p>
                        {acc.tags && (
                          <div className="tag-row">
                            {acc.tags.map((tag, i) => (
                              <span key={i} className="info-tag">
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {isiPaket.length > 0 && (
          <section className="info-panel">
            <div className="info-panel-head">
              <div>
                <span className="eyebrow">ISI PAKET</span>
                <h2>Yang Kamu Dapat di Dalam Kotak</h2>
              </div>
            </div>
            <ul className="paket-isi">
              {isiPaket.map((i) => (
                <li key={i.produkId}>
                  {i.thumbnail && (
                    <Image
                      src={i.thumbnail}
                      alt={i.nama}
                      width={64}
                      height={64}
                    />
                  )}
                  <span className="paket-isi-nama">{i.nama}</span>
                  <span className="paket-isi-qty">× {i.jumlah}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="reviews-panel" id="reviewsPanel">
          <div className="reviews-head">
            <div>
              <span className="eyebrow">
                <span className="eyebrow-dot"></span>SUARA PELANGGAN SETIA
              </span>
              <h2>Semua Ulasan Pembeli ({ringkasan.jumlah})</h2>
            </div>
            <div className="reviews-head-actions">
              <span className="verified-pill">
                ✓ Hanya Pembeli Terverifikasi
              </span>
              <button
                type="button"
                className="write-review-btn"
                onClick={handleOpenModal}
              >
                ✎ + Tulis Ulasan
              </button>
            </div>
          </div>

          <div className="rating-summary">
            <div className="rating-big">
              <span className="rating-number">
                {adaUlasan ? ringkasan.rata.toFixed(1) : "–"}
              </span>
              <span className="rating-caption">dari 5.0 bintang</span>
            </div>
            <div className="rating-mid">
              <span className="stars">
                {adaUlasan ? bintang(ringkasan.rata) : "☆☆☆☆☆"}
              </span>
              {adaUlasan && (
                <span className="rating-caption">{ringkasan.puas}% Puas</span>
              )}
            </div>
            <div className="rating-bars">
              {ringkasan.sebaran.map((rb) => (
                <div className="bar-row" key={rb.star}>
                  <span className="bar-label">{rb.star}★</span>
                  <span className="bar-track">
                    <span
                      className="bar-fill"
                      style={{ width: `${rb.percent}%` }}
                    ></span>
                  </span>
                  <span className="bar-pct">{rb.percent}%</span>
                </div>
              ))}
            </div>
            <div className="sort-box">
              <label htmlFor="sortReviews">Urutkan:</label>
              <select
                id="sortReviews"
                value={urut}
                onChange={(e) => {
                  setUrut(e.target.value);
                  setHalaman(1);
                }}
              >
                <option value="relevan">Paling Relevan</option>
                <option value="terbaru">Terbaru</option>
                <option value="tertinggi">Rating Tertinggi</option>
              </select>
            </div>
          </div>

          <div className="review-list">
            {muatUlasan && <p className="review-empty">Memuat ulasan...</p>}
            {!muatUlasan && ulasan.length === 0 && (
              <p className="review-empty">
                Belum ada ulasan. Jadilah yang pertama setelah membeli produk
                ini.
              </p>
            )}

            {ulasan.map((rev, i) => (
              <article key={rev.id} className="review-card">
                <div className="review-top">
                  <div className="review-author">
                    <span
                      className={`avatar ${
                        i % 2 === 0 ? "avatar-red" : "avatar-orange"
                      }`}
                    >
                      {rev.nama[0]?.toUpperCase()}
                    </span>
                    <div>
                      <div className="author-name-row">
                        <strong>{rev.nama}</strong>
                        <span className="verified-tag">
                          ✓ Pembeli Terverifikasi
                        </span>
                      </div>
                      <div className="review-meta">
                        <span className="stars small">
                          {bintang(rev.rating)}
                        </span>
                        <span className="meta-time">
                          {waktuTeks(rev.waktu)}
                        </span>
                        {rev.varian && (
                          <span className="meta-variant">
                            Varian: {rev.varian}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {rev.milikku && (
                    <button
                      type="button"
                      className="review-delete"
                      onClick={() => hapusUlasan(rev.id)}
                    >
                      Hapus ulasanku
                    </button>
                  )}
                </div>
                {rev.teks && <p className="review-text">{rev.teks}</p>}
                {rev.chips.length > 0 && (
                  <div className="tag-row">
                    {rev.chips.map((c) => (
                      <span key={c} className="info-tag">
                        {c}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>

          {ulasan.length < totalUlasan && (
            <div className="load-more-wrap">
              <button
                type="button"
                className="load-more-btn"
                onClick={() => setHalaman((prev) => prev + 1)}
              >
                Muat Lebih Banyak Ulasan
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
            </div>
          )}
        </section>

        {product.relatedProducts.length > 0 && (
          <section className="related-section">
            <div className="related-head">
              <div>
                <span className="eyebrow">PILIHAN KHAS LAINNYA</span>
                <h2>Kamu Mungkin Juga Suka</h2>
              </div>
              <Link href="/katalog" className="link-arrow-plain">
                Lihat Semua Katalog
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </Link>
            </div>

            <div className="related-grid">
              {product.relatedProducts.map((rel) => (
                <article key={rel.id} className="related-card">
                  <div className="related-thumb">
                    <span className="tag">
                      {rel.stock <= 0 ? "Habis" : rel.tag}
                    </span>
                    <Link href={`/katalog/${rel.id}`}>
                      <Image
                        src={rel.image}
                        alt={rel.name}
                        width={250}
                        height={200}
                      />
                    </Link>
                  </div>
                  <div className="related-info">
                    <h3>
                      <Link href={`/katalog/${rel.id}`}>{rel.name}</Link>
                    </h3>
                    <p>{rel.desc}</p>
                    <div className="related-bottom">
                      <span className="price">{rel.price}</span>
                      <button
                        type="button"
                        className="add-btn-small"
                        aria-label="Tambah"
                      >
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="white"
                          strokeWidth="2"
                        >
                          <circle cx="9" cy="21" r="1" />
                          <circle cx="20" cy="21" r="1" />
                          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>

      {isModalOpen && (
        <div className="modal-overlay active" onClick={handleCloseModal}>
          <div className="review-modal" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="modal-close"
              onClick={handleCloseModal}
              aria-label="Tutup"
            >
              &times;
            </button>

            <div className="modal-head">
              <div>
                <span className="eyebrow">ULASAN &amp; PENGALAMAN RASA</span>
                <h2>Tulis Ulasan &amp; Nilai Rasa Anda</h2>
              </div>
            </div>
            <div className="modal-divider"></div>

            {alasan === "belum_beli" && (
              <p className="review-empty">
                Ulasan hanya bisa ditulis oleh pembeli yang pesanannya sudah
                dibayar. Setelah kamu membeli produk ini, kembali ke sini ya.
              </p>
            )}
            {alasan === "sudah" && (
              <p className="review-empty">
                Kamu sudah mengulas produk ini. Terima kasih!
              </p>
            )}

            {alasan === null && (
              <>
                <div className="rating-input-row">
                  <span className="rating-input-label">Rating Anda:</span>
                  <div className="star-input">
                    {[1, 2, 3, 4, 5].map((val) => (
                      <button
                        key={val}
                        type="button"
                        className={`star-btn ${
                          val <= userRating ? "filled" : ""
                        }`}
                        onClick={() => setUserRating(val)}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                  <span className="rating-feedback-pill">
                    {FEEDBACK_MAP[userRating]} ({userRating}.0)
                  </span>
                </div>

                <p className="field-label">Pilih Kata Kunci Pengalaman:</p>
                <div className="keyword-chips">
                  {REVIEW_KEYWORD_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      className={`chip ${
                        activeChips.includes(chip) ? "active" : ""
                      }`}
                      onClick={() => toggleChip(chip)}
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                <textarea
                  className="review-textarea"
                  value={teks}
                  onChange={(e) => setTeks(e.target.value)}
                  maxLength={1000}
                  placeholder="Ceritakan pengalaman renyahnya keripik ini, tekstur, aroma, serta saran untuk tim kami..."
                ></textarea>

                {ulasanErr && <p className="review-error">{ulasanErr}</p>}

                <div className="modal-footer-row">
                  <button
                    type="button"
                    className="submit-review-btn"
                    onClick={kirimUlasan}
                    disabled={kirim}
                  >
                    {kirim ? "Mengirim..." : "Kirim Ulasan"}
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}