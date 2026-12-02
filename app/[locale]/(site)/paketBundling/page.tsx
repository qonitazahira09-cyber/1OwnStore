// app/[locale]/paketBundling/page.tsx
import { Link } from "@/i18n/routing";
import Image from "next/image";
import { supabase } from "@/lib/supabase";
import { rowToProduct } from "@/lib/produk";
import "./paketBundling.css";
import TambahCepat from "./TambahCepat";
import CariPaket from "./CariPaket";

export const dynamic = "force-dynamic";

const PENERIMA = [
  { nama: "Orang Tua", label: "Paket Orang Tua", ikon: <path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5" /> },
  {
    nama: "Teman & Rekan",
    label: "Paket Teman & Rekan",
    ikon: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <path d="M16 3.128a4 4 0 0 1 0 7.744" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <circle cx="9" cy="7" r="4" />
      </>
    ),
  },
  {
    nama: "Si Kecil",
    label: "Paket Si Kecil",
    ikon: (
      <>
        <path d="M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z" />
        <path d="M15 3v5a1 1 0 0 0 1 1h5" />
        <path d="M8 13h.01" />
        <path d="M16 13h.01" />
        <path d="M10 16s.8 1 2 1c1.3 0 2-1 2-1" />
      </>
    ),
  },
  {
    nama: "Keluarga",
    label: "Paket Keluarga",
    ikon: (
      <>
        <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
        <path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      </>
    ),
  },
];

const PER_HALAMAN = 6;
const HARI_TERBARU = 30;

const Ikon = ({ children }: { children: React.ReactNode }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

type Params = { penerima?: string; filter?: string; q?: string; hal?: number };
function buatHref(o: Params) {
  const sp = new URLSearchParams();
  if (o.penerima) sp.set("penerima", o.penerima);
  if (o.filter) sp.set("filter", o.filter);
  if (o.q) sp.set("q", o.q);
  if (o.hal && o.hal > 1) sp.set("hal", String(o.hal));
  const s = sp.toString();
  return s ? `/paketBundling?${s}` : "/paketBundling";
}

function nomorHalaman(total: number, cur: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, 2, total - 1, total, cur - 1, cur, cur + 1].filter((n) => n >= 1 && n <= total));
  const urut = [...set].sort((a, b) => a - b);
  const hasil: (number | "…")[] = [];
  urut.forEach((n, i) => {
    if (i > 0 && n - urut[i - 1] > 1) hasil.push("…");
    hasil.push(n);
  });
  return hasil;
}

export default async function BundlingPage({
  searchParams,
}: {
  searchParams: Promise<{ penerima?: string; filter?: string; q?: string; hal?: string }>;
}) {
  const sp = await searchParams;
  const penerima = PENERIMA.find((p) => p.nama === sp.penerima)?.nama;
  const filter = !penerima && (sp.filter === "terbaru" || sp.filter === "promo") ? sp.filter : undefined;
  const q = (sp.q ?? "").trim().slice(0, 60);

    const { data, error } = await supabase
    .from("produk")
    .select("*")
    .eq("tipe", "paket")
    .neq("aktif", false)
    .order("created_at", { ascending: false });
  if (error) console.error("Gagal memuat paket:", error.message);

  const rows = data ?? [];
  const batas = Date.now() - HARI_TERBARU * 24 * 60 * 60 * 1000;
  const kata = q.toLowerCase().split(/\s+/).filter(Boolean);

  const cocok = rows.filter((r: any) => {
    if (penerima && r.penerima !== penerima) return false;
    if (filter === "terbaru" && new Date(r.created_at).getTime() < batas) return false;
    if (filter === "promo" && !(Number(r.price_old) > Number(r.price))) return false;
    if (kata.length) {
      const teks = `${r.name ?? ""} ${r.penerima ?? ""}`.toLowerCase();
      if (!kata.every((k) => teks.includes(k))) return false;
    }
    return true;
  });

  const totalHal = Math.max(1, Math.ceil(cocok.length / PER_HALAMAN));
  const hal = Math.min(totalHal, Math.max(1, Number(sp.hal) || 1));
  const tampil = cocok.slice((hal - 1) * PER_HALAMAN, hal * PER_HALAMAN).map(rowToProduct);

  // Rating asli (satu query untuk semua)
  const { data: ulasanRows } = await supabase.from("ulasan").select("produk_id, rating");
  const ratingMap = new Map<string, { total: number; jumlah: number }>();
  for (const u of ulasanRows ?? []) {
    const k = String((u as any).produk_id);
    const cur = ratingMap.get(k) ?? { total: 0, jumlah: 0 };
    cur.total += (u as any).rating;
    cur.jumlah += 1;
    ratingMap.set(k, cur);
  }

  const semuaAktif = !penerima && !filter;
  const link = (n: number) => buatHref({ penerima, filter, q, hal: n });

  return (
    <main>
      <section className="catalog-hero">
        <Image
          src="/foto/hi.jpg"
          alt="Koleksi Buah Tangan"
          fill
          priority
          className="catalog-hero-bg"
        />
        <div className="catalog-hero-content">
          <span className="hero-pill">KATALOG BUNDLING</span>
          <h1>Koleksi Buah Tangan</h1>
        </div>
      </section>

      <section className="shop-section">
        <div className="section-container">
          <div className="shop-toolbar">
            <h2>Paket Bingkisan</h2>
            <CariPaket penerima={penerima} filter={filter} q={q} />
          </div>

          <div className="shop-layout">
            <aside className="shop-sidebar">
              <h3>Penerima Bingkisan</h3>
              <ul className="category-list">
                <li className={semuaAktif ? "active" : ""}>
                  <Link href={buatHref({ q })}>
                    <Ikon>
                      <path d="M12 22v-9" />
                      <path d="M15.17 2.21a1.67 1.67 0 0 1 1.63 0L21 4.57a1.93 1.93 0 0 1 0 3.36L8.82 14.79a1.655 1.655 0 0 1-1.64 0L3 12.43a1.93 1.93 0 0 1 0-3.36z" />
                      <path d="M20 13v3.87a2.06 2.06 0 0 1-1.11 1.83l-6 3.08a1.93 1.93 0 0 1-1.78 0l-6-3.08A2.06 2.06 0 0 1 4 16.87V13" />
                      <path d="M21 12.43a1.93 1.93 0 0 0 0-3.36L8.83 2.2a1.64 1.64 0 0 0-1.63 0L3 4.57a1.93 1.93 0 0 0 0 3.36l12.18 6.86a1.636 1.636 0 0 0 1.63 0z" />
                    </Ikon>
                    Semua Paket
                  </Link>
                  {semuaAktif && <span className="count-badge">{cocok.length}</span>}
                </li>
                {PENERIMA.map((p) => (
                  <li key={p.nama} className={penerima === p.nama ? "active" : ""}>
                    <Link href={buatHref({ penerima: p.nama, q })}>
                      <Ikon>{p.ikon}</Ikon>
                      {p.label}
                    </Link>
                    {penerima === p.nama && <span className="count-badge">{cocok.length}</span>}
                  </li>
                ))}
              </ul>

              <div className="filter-list">
                <Link href={buatHref({ filter: "terbaru", q })} className={`filter-item ${filter === "terbaru" ? "active" : ""}`}>
                  <span>
                    <Ikon>
                      <circle cx="12" cy="12" r="10" />
                      <path d="M12 6v6l4 2" />
                    </Ikon>
                    Produk Terbaru
                  </span>
                  {filter === "terbaru" && <span className="count-badge">{cocok.length}</span>}
                </Link>
                <Link href={buatHref({ filter: "promo", q })} className={`filter-item ${filter === "promo" ? "active" : ""}`}>
                  <span>
                    <Ikon>
                      <line x1="19" x2="5" y1="5" y2="19" />
                      <circle cx="6.5" cy="6.5" r="2.5" />
                      <circle cx="17.5" cy="17.5" r="2.5" />
                    </Ikon>
                    Promo Spesial
                  </span>
                  {filter === "promo" && <span className="count-badge">{cocok.length}</span>}
                </Link>
              </div>
            </aside>

            <div className="shop-main">
              <div className="product-grid">
                {tampil.map((item) => {
                  const r = ratingMap.get(String(item.id));
                  return (
                    <article className="shop-card" key={item.id}>
                      <div className="shop-thumb">
                        <span className="tag">{item.stock <= 0 ? "HABIS" : "BUNDLING"}</span>
                        <Link href={`/katalog/${item.id}`}>
                          <Image
                            src={item.thumbnail || item.images[0] || "/foto/placeholder.jpg"}
                            alt={item.name}
                            width={300}
                            height={200}
                          />
                        </Link>
                      </div>
                      <div className="shop-info">
                        <h3>
                          <Link href={`/katalog/${item.id}`}>{item.name}</Link>
                        </h3>
                        <div className="rating">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="#F0801C" stroke="none">
                            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                          </svg>
                          {r ? (
                            <>
                              {(r.total / r.jumlah).toFixed(1)}{" "}
                              <span className="review-count">({r.jumlah} Ulasan)</span>
                            </>
                          ) : (
                            <span className="review-count">Belum ada ulasan</span>
                          )}
                        </div>
                        <div className="shop-bottom">
                          <span className="shop-price">
                            Rp {item.price.toLocaleString("id-ID")}
                            {item.priceOld ? (
                              <span className="shop-old">Rp {item.priceOld.toLocaleString("id-ID")}</span>
                            ) : null}
                          </span>
                          <TambahCepat produkId={item.id} habis={item.stock <= 0} />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {tampil.length === 0 && (
                <p className="paket-kosong">
                  {q ? `Tidak ada paket yang cocok dengan "${q}".` : "Belum ada paket untuk filter ini."}
                </p>
              )}

              {totalHal > 1 && (
                <>
                  <div className="pagination-divider"></div>
                  <nav className="pagination">
                    {hal > 1 ? (
                      <Link href={link(hal - 1)} className="page-nav prev">← Previous</Link>
                    ) : (
                      <span className="page-nav prev" style={{ opacity: 0.35 }}>← Previous</span>
                    )}
                    <div className="page-numbers">
                      {nomorHalaman(totalHal, hal).map((n, i) =>
                        n === "…" ? (
                          <span key={`d${i}`} className="page-dots">&hellip;</span>
                        ) : (
                          <Link key={n} href={link(n)} className={`page-num ${n === hal ? "active" : ""}`}>
                            {n}
                          </Link>
                        )
                      )}
                    </div>
                    {hal < totalHal ? (
                      <Link href={link(hal + 1)} className="page-nav next">Next →</Link>
                    ) : (
                      <span className="page-nav next" style={{ opacity: 0.35 }}>Next →</span>
                    )}
                  </nav>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}