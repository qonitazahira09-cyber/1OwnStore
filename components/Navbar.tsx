"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { Link, useRouter } from "@/i18n/routing";
import { useSession } from "next-auth/react";

export default function Navbar() {
  const t = useTranslations("Navbar");
  const router = useRouter();
  const { data: session, status } = useSession();

  const pathname = usePathname();
  const path = pathname.replace(/^\/[a-z]{2}(?=\/|$)/, "") || "/";
  const isActive = (href: string) =>
    href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
  const [cartCount, setCartCount] = useState(0);
  const [query, setQuery] = useState("");

  const diKatalog = path === "/katalog" || path.startsWith("/katalog/");
  const diPaket = path === "/paketBundling" || path.startsWith("/paketBundling/");

  // isi kolom pencarian dari URL (?q=...) saat berada di katalog / paketBundling,
  // kosongkan di halaman lain
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q") ?? "";
    setQuery(diKatalog || diPaket ? q : "");
  }, [pathname, diKatalog, diPaket]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();

    // di halaman paketBundling: cari di paket, pertahankan filter yang aktif
    if (diPaket) {
      const cur = new URLSearchParams(window.location.search);
      const sp = new URLSearchParams();
      const penerima = cur.get("penerima");
      const filter = cur.get("filter");
      if (penerima) sp.set("penerima", penerima);
      if (filter) sp.set("filter", filter);
      if (q) sp.set("q", q);
      const s = sp.toString();
      router.push(s ? `/paketBundling?${s}` : "/paketBundling");
      return;
    }

    // halaman lain: cari di katalog
    router.push(q ? `/katalog?q=${encodeURIComponent(q)}` : "/katalog");
  }

  useEffect(() => {
    async function loadCount() {
      try {
        const res = await fetch("/api/keranjang", { cache: "no-store" });
        if (!res.ok) {
          setCartCount(0);
          return;
        }
        const data = await res.json();
        setCartCount(data.jumlahItem ?? 0);
      } catch {
        setCartCount(0);
      }
    }

    loadCount();
    window.addEventListener("cart-updated", loadCount);
    return () => window.removeEventListener("cart-updated", loadCount);
  }, [pathname]);

  async function handleProtectedNav(e: React.MouseEvent, destination: string) {
    e.preventDefault();

    if (status === "authenticated" || session) {
      router.push(destination);
      return;
    }

    try {
      const res = await fetch("/api/user/me");

      if (!res.ok) {
        router.push("/masuk");
        return;
      }

      router.push(destination);
    } catch (err) {
      console.error("Gagal cek status login:", err);
      router.push("/masuk");
    }
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="logo" aria-label="1OwnStore">
  {/* eslint-disable-next-line @next/next/no-img-element */}
  <img src="/foto/logo.png" alt="1OwnStore" className="logo-img" />
</Link>

        <nav className="main-nav">
          <Link href="/" className={isActive("/") ? "active" : undefined} aria-current={isActive("/") ? "page" : undefined}>
            {t("beranda")}
          </Link>
          <Link href="/katalog" className={isActive("/katalog") ? "active" : undefined} aria-current={isActive("/katalog") ? "page" : undefined}>
            {t("katalog")}
          </Link>
          <Link href="/paketBundling" className={isActive("/paketBundling") ? "active" : undefined} aria-current={isActive("/paketBundling") ? "page" : undefined}>
            {t("paketBundling")}
          </Link>
        </nav>

        <div className="header-actions">
          <form className="search-box" role="search" onSubmit={handleSearch}>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("cariPlaceholder")}
              aria-label={t("cari")}
            />
            <button type="submit" className="search-btn" aria-label={t("cari")}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </button>
          </form>

          <Link
            href="/cart"
            className="icon-btn cart-btn"
            aria-label={t("keranjang")}
            onClick={(e) => handleProtectedNav(e, "/cart")}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
            {cartCount > 0 && (
              <span className="cart-badge">{cartCount > 99 ? "99+" : cartCount}</span>
            )}
          </Link>

          <Link
            href="/profile/pesanan"
            className="icon-btn"
            aria-label={t("akun")}
            onClick={(e) => handleProtectedNav(e, "/profile/pesanan")}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </Link>

          <LanguageSwitcher />
        </div>
      </div>
    </header>
  );
}