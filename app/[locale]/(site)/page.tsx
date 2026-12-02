// app/[locale]/page.tsx
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import Image from "next/image";
import { supabase } from "@/lib/supabase";
import { rowToProduct } from "@/lib/produk";
import AddToCartButton from "./katalog/AddToCartButton";
import "./beranda/beranda.css";

export const dynamic = "force-dynamic";

const MAX_PRODUCTS = 4;

async function getHomeProducts() {
  // 1. Ambil produk Best Seller dulu (maks 4)
  const { data: best, error } = await supabase
    .from("produk")
    .select("*")
    .eq("tipe", "satuan")
    .neq("aktif", false)
    .eq("is_best_seller", true)
    .order("created_at", { ascending: false })
    .limit(MAX_PRODUCTS);

  if (error) console.error("Gagal memuat produk beranda:", error.message);

  const items = (best ?? []).map((r) => ({
    product: rowToProduct(r),
    isBestSeller: true,
  }));

  // 2. Kalau kurang dari 4, isi dengan produk lain (non best seller, terbaru dulu)
  if (items.length < MAX_PRODUCTS) {
    const { data: others } = await supabase
      .from("produk")
      .select("*")
      .eq("tipe", "satuan")
      .neq("aktif", false)
      .eq("is_best_seller", false)
      .order("created_at", { ascending: false })
      .limit(MAX_PRODUCTS - items.length);

    for (const r of others ?? []) {
      items.push({ product: rowToProduct(r), isBestSeller: false });
    }
  }

  return items;
}

export default async function Home() {
  const t = await getTranslations("Home");
  const items = await getHomeProducts();

  return (
    <main>
      <section className="hero">
        <div className="hero-bg">
          <Image
            src="/foto/h.jpg"
            alt={t("heroTitleLine1")}
            fill
            priority
            className="hero-bg-img"
          />
          <div className="hero-overlay" />
        </div>

        <div className="hero-content">
          <span className="hero-eyebrow">
            <span className="dot"></span>{t("heroEyebrow")}
          </span>
          <h1 className="hero-title">
            {t("heroTitleLine1")}<br />
            <span className="accent-text">{t("heroTitleAccent")}</span>
          </h1>
          <Link href="#favorites" className="btn-orange">
            {t("btnLihatKoleksi")}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </Link>
        </div>
      </section>

      <section className="favorites" id="favorites">
        <div className="section-container">
          <div className="favorites-head">
            <div>
              <h2>
                <span className="head-bar"></span>{t("favoritesTitle")}
              </h2>
              <p className="section-sub">{t("favoritesSub")}</p>
            </div>
            <Link href="/katalog" className="link-arrow">
              {t("lihatSelengkapnya")}
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </Link>
          </div>

          <div className="product-grid">
            {items.map(({ product: p, isBestSeller }) => (
              <article className="product-card" key={p.id}>
                <div className="product-thumb">
                  {isBestSeller && (
                    <span className="badge badge-bestseller">{t("badgeBestseller")}</span>
                  )}
                  <Link href={`/katalog/${p.id}`}>
                    <Image
                      src={p.thumbnail || p.images[0] || "/foto/placeholder.jpg"}
                      alt={p.name}
                      width={300}
                      height={200}
                      unoptimized
                    />
                  </Link>
                </div>
                <div className="product-info">
                  <h3>
                    <Link href={`/katalog/${p.id}`}>{p.name}</Link>
                  </h3>
                  <p className="product-desc">{p.badgeTagline || p.category}</p>
                  <div className="product-bottom">
                    <span className="price">Rp {p.price.toLocaleString("id-ID")}</span>
                    <AddToCartButton
                      produkId={p.id}
                      perluPilih={(p.variants?.length ?? 0) > 0 || (p.sizes?.length ?? 0) > 0}
                      habis={p.stock <= 0}
                    />
                  </div>
                </div>
              </article>
            ))}

            {items.length === 0 && <p>Belum ada produk.</p>}
          </div>
        </div>
      </section>

      <section className="snackbox-section">
        <div className="section-container">
          <div className="snackbox-card">
            <div className="snackbox-text">
              <span className="hero-eyebrow light">
                <span className="dot"></span>{t("snackboxEyebrow")}
              </span>
              <h2>
                {t("snackboxTitleLine1")} <br />
                {t("snackboxTitleLine2")}<br /> {t("snackboxTitleLine3")}
              </h2>
              <p>{t("snackboxDesc")}</p>
              <Link href="/paketBundling" className="btn-orange">
                {t("btnPilihKotak")}
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </Link>
            </div>
            <div className="snackbox-image">
              <Image
                src="/foto/hi.jpg"
                alt={t("snackboxTitleLine1") + " " + t("snackboxTitleLine2")}
                width={500}
                height={500}
              />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}