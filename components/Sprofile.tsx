"use client";

import { useState, useEffect } from "react";
import { Link } from "@/i18n/routing";
import { usePathname } from "next/navigation";
import styles from "./Sprofile.module.css";
import { signOut } from "next-auth/react";

// Badge diisi dari database lewat key "aktif" / "tagihan"
const menuItems = [
  { icon: "", label: "Pesanan", href: "/profile/pesanan" },
  { icon: "", label: "Biodata Diri", href: "/profile/biodataProfile" },
  { icon: "", label: "Pengaturan & Keamanan", href: "/profile/pengaturanProfile" },
];

type UserData = {
  nama: string;
  email: string;
};

type Ringkas = { aktif: number; tagihan: number };

export default function Sprofile() {
  const pathname = usePathname();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [user, setUser] = useState<UserData | null>(null);
  const [ringkas, setRingkas] = useState<Ringkas>({ aktif: 0, tagihan: 0 });

  useEffect(() => {
    fetch("/api/user/me")
      .then((res) => res.json())
      .then((data) => {
        const userName = data.nama || data.name;
        if (userName) setUser({ ...data, nama: userName });
      })
      .catch(() => setUser(null));
  }, []);

  // Angka badge dari database; dimuat ulang saat pindah halaman, tiap 30 detik,
  // dan saat ada pembayaran/pembatalan (event cart-updated)
  useEffect(() => {
    async function muatRingkas() {
      try {
        const res = await fetch("/api/pesanan/ringkas", { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        setRingkas({ aktif: json.aktif ?? 0, tagihan: json.tagihan ?? 0 });
      } catch {
        /* badge dibiarkan seperti sebelumnya */
      }
    }

    muatRingkas();
    const t = setInterval(muatRingkas, 30000);
    window.addEventListener("cart-updated", muatRingkas);
    return () => {
      clearInterval(t);
      window.removeEventListener("cart-updated", muatRingkas);
    };
  }, [pathname]);

  const initials = user
    ? user.nama
        .split(" ")
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "";

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      await signOut({ redirect: false });
      window.location.href = "/id/masuk";
    } catch (err) {
      console.error(err);
      setLoggingOut(false);
    }
  }

  return (
    <>
      <aside className={styles.sidebar}>
        <div className={styles.profileCard}>
          <div className={styles.avatarBox}>
            <span className={styles.avatar}>{initials || "..."}</span>
            <span className={styles.onlineDot} />
          </div>
          <h3 className={styles.profileName}>{user ? user.nama : "Memuat..."}</h3>
          <p className={styles.profileEmail}>{user ? user.email : ""}</p>
        </div>

        <nav className={styles.menu}>
          {menuItems.map((item) => {
            const active = pathname.endsWith(item.href);
            const badge =
              item.href === "/profile/pesanan"
                ? ringkas.tagihan > 0
                  ? `${ringkas.tagihan} tagihan`
                  : ringkas.aktif > 0
                  ? `${ringkas.aktif} aktif`
                  : ""
                : "";

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`${styles.menuItem} ${active ? styles.menuItemActive : ""}`}
              >
                <span className={styles.menuLeft}>
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </span>
                {badge && (
                  <span className={`${styles.menuBadge} ${active ? styles.menuBadgeActive : ""}`}>
                    {badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <button
          className={`${styles.menuItem} ${styles.menuItemDanger} ${
            showLogoutModal ? styles.menuItemDangerActive : ""
          }`}
          onClick={() => setShowLogoutModal(true)}
        >
          <span className={styles.menuLeft}>
            <span>↪</span>
            <span>Keluar Akun</span>
          </span>
          {showLogoutModal && <span className={styles.dangerDot} />}
        </button>

        <div className={styles.helpBox}>
          <p className={styles.helpTitle}>Butuh Bantuan Akun?</p>
          <p className={styles.helpText}>
            Hubungi Layanan Sahabat Malang Fresh setiap hari 08.00 - 21.00 WIB.
          </p>
        </div>
      </aside>

      {/* ================= MODAL KONFIRMASI LOGOUT ================= */}
      {showLogoutModal && (
        <div className={styles.overlay} onClick={() => setShowLogoutModal(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <span className={styles.modalIcon}>↪</span>

            <h2 className={styles.modalTitle}>Yakin Ingin Keluar dari Akun Malang Fresh?</h2>

            <p className={styles.modalDesc}>
              {ringkas.aktif > 0 && (
                <>
                  Kamu masih memiliki{" "}
                  <span className={styles.highlightOrange}>{ringkas.aktif} pesanan aktif</span>{" "}
                  yang sedang diproses.{" "}
                </>
              )}
              {ringkas.tagihan > 0 && (
                <>
                  Ada juga{" "}
                  <span className={styles.highlightBrown}>{ringkas.tagihan} tagihan</span> yang
                  belum dibayar.{" "}
                </>
              )}
              Pastikan kamu mengingat email dan kata sandi saat ingin masuk kembali.
            </p>

            <div className={styles.userBox}>
              <span className={styles.userAvatar}>{initials}</span>
              <div className={styles.userInfo}>
                <p className={styles.userName}>{user?.nama}</p>
                <p className={styles.userEmail}>{user?.email}</p>
              </div>
            </div>

            <div className={styles.modalActions}>
              <button
                className={styles.btnCancel}
                onClick={() => setShowLogoutModal(false)}
                disabled={loggingOut}
              >
                Batal &amp; Tetap di Sini
              </button>
              <button className={styles.btnConfirm} onClick={handleLogout} disabled={loggingOut}>
                {loggingOut ? "Memproses..." : "Ya, Keluar dari Akun"}
              </button>
            </div>

            
          </div>
        </div>
      )}
    </>
  );
}