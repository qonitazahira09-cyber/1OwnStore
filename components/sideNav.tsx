"use client";

import React, { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import styles from "./sideNav.module.css";
import { signOut } from "next-auth/react";

function cx(...classes: Array<string | false | undefined>) {
  return classes.filter(Boolean).join(" ");
}

/* ---------------- Icons ---------------- */

const IconGrid = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <rect x="3" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
  </svg>
);

const IconBox = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <path d="M12 3 3 7.5 12 12l9-4.5L12 3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M3 7.5V16.5L12 21l9-4.5V7.5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M12 12V21" stroke="currentColor" strokeWidth="1.8" />
  </svg>
);

const IconGift = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <rect x="3" y="8" width="18" height="4" rx="1" stroke="currentColor" strokeWidth="1.8" />
    <path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7M12 8v12" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M12 8c-1-3-5-4-5-1.5C7 8 9 8 12 8Zm0 0c1-3 5-4 5-1.5C17 8 15 8 12 8Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
  </svg>
);

const IconLock = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <rect x="4.5" y="10.5" width="15" height="10" rx="2" stroke="currentColor" strokeWidth="1.8" />
    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="1.8" />
  </svg>
);

const IconChart = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <path d="M4 20V10M12 20V4M20 20v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

const IconUser = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.8" />
    <path d="M4 20c0-4 3.6-6 8-6s8 2 8 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

const IconSettings = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
    <path
      d="M19.4 13.5c.1-.5.1-1 0-1.5l1.6-1.2-1.5-2.6-1.9.6a5.6 5.6 0 0 0-1.3-.8l-.3-2H10l-.3 2c-.5.2-.9.5-1.3.8l-1.9-.6-1.5 2.6L6.6 12c-.1.5-.1 1 0 1.5L5 14.7l1.5 2.6 1.9-.6c.4.3.8.6 1.3.8l.3 2h3.9l.3-2c.5-.2.9-.5 1.3-.8l1.9.6 1.5-2.6-1.6-1.2Z"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
);

const IconLogout = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M16 17l5-5-5-5M21 12H9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const IconSearch = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
    <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" />
    <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

const IconBell = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <path
      d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5H4.5S6 13 6 9Z"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <path d="M10 18a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
);

/* ---------------- Types ---------------- */

export type MenuKey = "dashboard" | "produk" | "paket" | "pesanan" | "laporan" | "profil" | "pengaturan";

interface NavItem {
  key: MenuKey;
  label: string;
  icon: () => React.JSX.Element;
}

interface Notif {
  id: string;
  type: "pesanan" | "stok";
  title: string;
  desc: string;
  time: string;
  href: string;
  image?: string | null;
}

interface AppShellProps {
  activeMenu?: MenuKey;
  onMenuChange?: (key: MenuKey) => void;
  /** Prefix bahasa untuk link, mis. "/en" */
  basePath?: string;
  /** Lokasi logo di folder public, mis. "/logo.png" */
  logoSrc?: string;
  userName?: string;
  userRole?: string;
  userInitials?: string;
  searchPlaceholder?: string;
  children: ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  { key: "dashboard", label: "Dashboard", icon: IconGrid },
  { key: "produk", label: "Kelola Produk", icon: IconBox },
  { key: "paket", label: "Kelola Paket", icon: IconGift },
  { key: "pesanan", label: "Kelola Pesanan", icon: IconLock },
  { key: "laporan", label: "Laporan Penjualan", icon: IconChart },
  { key: "profil", label: "Profil Saya", icon: IconUser },
  { key: "pengaturan", label: "Pengaturan Toko", icon: IconSettings },
];

const MENU_PATH: Record<MenuKey, string> = {
  dashboard: "/admin/dashboard", // sesuaikan dengan route dashboard-mu
  produk: "/admin/kelola",
  paket: "/admin/paket",
  pesanan: "/admin/pesanan",
  laporan: "/admin/laporan",
  profil: "/admin/profile",
  pengaturan: "/admin/pengaturan",
};

/**
 * Halaman tujuan pencarian, tergantung menu yang sedang aktif.
 * Menu lain (dashboard, laporan, profil, pengaturan) mencari di Kelola Pesanan.
 * Halaman tujuan harus membaca query "?q=" (lihat catatan di bawah).
 */
const SEARCH_PATH: Partial<Record<MenuKey, string>> = {
  produk: MENU_PATH.produk,
  paket: MENU_PATH.paket,
  pesanan: MENU_PATH.pesanan,
};
const SEARCH_DEFAULT = MENU_PATH.pesanan;

function menuDariPath(pathname: string): MenuKey | null {
  // buang prefix bahasa, mis. "/en/admin/profile" -> "/admin/profile"
  const p = pathname.replace(/^\/[a-z]{2}(?=\/)/, "");
  for (const [key, path] of Object.entries(MENU_PATH) as [MenuKey, string][]) {
    if (p === path || p.startsWith(path + "/")) return key;
  }
  return null;
}

const SEEN_KEY = "admin_notif_seen";
const REFRESH_MS = 60_000;

function timeAgo(iso: string) {
  const min = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (min < 1) return "Baru saja";
  if (min < 60) return `${min} menit lalu`;
  if (min < 1440) return `${Math.floor(min / 60)} jam lalu`;
  return `${Math.floor(min / 1440)} hari lalu`;
}

/* ---------------- Component ---------------- */

export default function AppShell({
  activeMenu = "produk",
  onMenuChange,
  basePath = "",
  logoSrc = "/foto/logo.png",
  userName = "Admin 1OwnStore",
  userRole = "OWNER",
  userInitials = "AO",
  searchPlaceholder = "Cari transaksi, produk, atau pelanggan...",
  children,
}: AppShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const menuAktif = menuDariPath(pathname) ?? activeMenu;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [seen, setSeen] = useState<string[]>([]);
  const [profil, setProfil] = useState<{ nama: string; foto: string | null } | null>(null);
  const bellRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  /* --- Pencarian --- */

  // isi kolom dari URL (?q=...) di halaman yang punya pencarian, kosongkan di halaman lain
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q") ?? "";
    setQuery(SEARCH_PATH[menuAktif] ? q : "");
  }, [pathname, menuAktif]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    const tujuan = SEARCH_PATH[menuAktif] ?? SEARCH_DEFAULT;
    router.push(`${basePath}${tujuan}${q ? `?q=${encodeURIComponent(q)}` : ""}`);
  }

  // pintasan keyboard: Ctrl+K / Cmd+K fokus ke kolom pencarian
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* --- Notifikasi & profil --- */

  const loadNotifs = useCallback(() => {
    fetch("/api/admin/notifikasi")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setNotifs(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, []);

  const loadProfil = useCallback(() => {
    fetch("/api/admin/profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        const nama = [d.nama_depan, d.nama_belakang].filter(Boolean).join(" ");
        setProfil({ nama, foto: d.foto ?? null });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    try {
      setSeen(JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]"));
    } catch {
      setSeen([]);
    }
    loadNotifs();
    const timer = setInterval(loadNotifs, REFRESH_MS);
    return () => clearInterval(timer);
  }, [loadNotifs]);

  useEffect(() => {
    loadProfil();
    // dipicu halaman profil setelah simpan / ganti foto
    window.addEventListener("profile-updated", loadProfil);
    return () => window.removeEventListener("profile-updated", loadProfil);
  }, [loadProfil]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!bellRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  const unread = notifs.filter((n) => !seen.includes(n.id));

  const namaTampil = profil?.nama || userName;
  const inisialTampil = profil?.nama
    ? profil.nama.split(" ").filter(Boolean).slice(0, 2).map((s) => s[0]).join("").toUpperCase()
    : userInitials;

  function markSeen(ids: string[]) {
    // hanya simpan id yang masih ada, supaya daftar tidak membengkak
    const next = Array.from(new Set([...seen, ...ids])).filter((id) => notifs.some((n) => n.id === id));
    setSeen(next);
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(next));
    } catch {}
  }

  function openNotif(n: Notif) {
    markSeen([n.id]);
    setOpen(false);
    router.push(`${basePath}${n.href}`);
  }

  async function handleLogout() {
  try {
    // hapus cookie "token" (login email/password)
    await fetch("/api/auth/logout", { method: "POST" });
  } catch {}

  try {
    // hapus session Google (NextAuth), tanpa redirect otomatis
    await signOut({ redirect: false });
  } catch {}

  // reload penuh supaya semua state ikut bersih
  window.location.href = `${basePath}/masuk`;
}

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoSrc} alt="1OwnStore" className={styles.brandLogo} />
        </div>

        <nav className={styles.nav}>
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              className={cx(styles.navItem, key === menuAktif && styles.navItemActive)}
              onClick={() => {
                if (onMenuChange) onMenuChange(key);
                else router.push(`${basePath}${MENU_PATH[key]}`);
              }}
            >
              <Icon />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <button type="button" className={styles.logout} onClick={handleLogout}>
  <IconLogout />
  <span>Logout</span>
</button>
      </aside>

      <div className={styles.main}>
        <header className={styles.navbar}>
          <form className={styles.search} role="search" onSubmit={handleSearch}>
            <IconSearch />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label="Cari"
            />
            <kbd className={styles.kbd}>⌘K</kbd>
          </form>

          <div className={styles.navbarRight}>
            <div className={styles.bellWrap} ref={bellRef}>
              <button
                type="button"
                className={styles.iconBtn}
                aria-label="Notifikasi"
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
              >
                <IconBell />
                {unread.length > 0 && <span className={styles.dot} />}
              </button>

              {open && (
                <div className={styles.notifPanel}>
                  <div className={styles.notifHead}>
                    <strong>Notifikasi</strong>
                    {unread.length > 0 && (
                      <button type="button" className={styles.notifMark} onClick={() => markSeen(notifs.map((n) => n.id))}>
                        Tandai semua dibaca
                      </button>
                    )}
                  </div>

                  <div className={styles.notifList}>
                    {notifs.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        className={cx(styles.notifItem, !seen.includes(n.id) && styles.notifUnread)}
                        onClick={() => openNotif(n)}
                      >
                        <span className={cx(styles.notifIcon, n.type === "stok" && styles.notifIconWarn)}>
  {n.image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={n.image} alt="" />
  ) : n.type === "pesanan" ? (
    "📦"
  ) : (
    "⚠️"
  )}
</span>
                        <span className={styles.notifText}>
                          <strong>{n.title}</strong>
                          <span>{n.desc}</span>
                          {n.type === "pesanan" && <small>{timeAgo(n.time)}</small>}
                        </span>
                      </button>
                    ))}
                    {notifs.length === 0 && <p className={styles.notifEmpty}>Tidak ada notifikasi.</p>}
                  </div>
                </div>
              )}
            </div>

            <div className={styles.divider} />

            <button
              type="button"
              className={styles.user}
              aria-label="Buka profil saya"
              onClick={() => router.push(`${basePath}/admin/profile`)}
            >
              <div className={styles.userText}>
                <span className={styles.userName}>{namaTampil}</span>
                <span className={styles.userRole}>{userRole}</span>
              </div>
              <div className={styles.avatar}>
                {profil?.foto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profil.foto} alt="" />
                ) : (
                  inisialTampil
                )}
              </div>
            </button>
          </div>
        </header>

        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}