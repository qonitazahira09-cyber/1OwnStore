"use client";

import { useEffect, useState } from "react";
import Sprofile from "@/components/Sprofile";
import styles from "./pengaturanPro.module.css";
import { useRouter } from "@/i18n/routing";

type Pengaturan = {
  notif_whatsapp: boolean;
  notif_email: boolean;
  password_updated_at: string | null;
  punya_password: boolean;
};

const tgl = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

export default function PengaturanPage() {
  const router = useRouter();
  const [data, setData] = useState<Pengaturan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [notifWa, setNotifWa] = useState(true);
  const [notifEmail, setNotifEmail] = useState(true);
  const [savingNotif, setSavingNotif] = useState(false);
  const [pesanNotif, setPesanNotif] = useState("");

  const [formPw, setFormPw] = useState(false);
  const [lama, setLama] = useState("");
  const [baru, setBaru] = useState("");
  const [ulang, setUlang] = useState("");
  const [savingPw, setSavingPw] = useState(false);
  const [pesanPw, setPesanPw] = useState("");

  async function muat() {
    try {
      const res = await fetch("/api/pengaturan", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/masuk");
        return;
      }
      if (!res.ok) throw new Error();
      const j: Pengaturan = await res.json();
      setData(j);
      setNotifWa(j.notif_whatsapp);
      setNotifEmail(j.notif_email);
    } catch {
      setError("Pengaturan gagal dimuat. Muat ulang halaman ini.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    muat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function simpanNotif() {
    setSavingNotif(true);
    setPesanNotif("");
    try {
      const res = await fetch("/api/pengaturan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notif_whatsapp: notifWa, notif_email: notifEmail }),
      });
      const j = await res.json().catch(() => ({}));
      setPesanNotif(res.ok ? "Pengaturan tersimpan." : j.message || "Gagal menyimpan.");
    } catch {
      setPesanNotif("Koneksi bermasalah, coba lagi.");
    } finally {
      setSavingNotif(false);
    }
  }

  async function ubahPassword() {
    setPesanPw("");
    if (baru.length < 8) return setPesanPw("Kata sandi baru minimal 8 karakter.");
    if (baru !== ulang) return setPesanPw("Konfirmasi kata sandi tidak sama.");

    setSavingPw(true);
    try {
      const res = await fetch("/api/pengaturan/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lama, baru }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPesanPw(j.message || "Gagal mengubah kata sandi.");
        return;
      }
      setLama("");
      setBaru("");
      setUlang("");
      setFormPw(false);
      await muat();
      setPesanPw("Kata sandi berhasil diubah.");
    } catch {
      setPesanPw("Koneksi bermasalah, coba lagi.");
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <main className={styles.wrapper}>
      <Sprofile />

      <section className={styles.content}>
        <div className={styles.headCard}>
          <p className={styles.eyebrow}>PENGATURAN AKUN</p>
          <h1 className={styles.title}>Pengaturan Akun &amp; Keamanan</h1>
          <p className={styles.desc}>Kelola kata sandi dan preferensi notifikasi pesanan Anda.</p>

          <hr className={styles.divider} />

          {loading && <p>Memuat pengaturan...</p>}
          {!loading && error && <p>{error}</p>}

          {!loading && data && (
            <>
              {/* ===== Kata Sandi ===== */}
              <div className={styles.card}>
                <div className={styles.cardRow}>
                  <div>
                    <p className={styles.cardTitle}> Keamanan Kata Sandi</p>
                    <p className={styles.cardDesc}>
                      {data.password_updated_at ? (
                        <>Terakhir diperbarui <b>{tgl(data.password_updated_at)}</b>.</>
                      ) : data.punya_password ? (
                        "Disarankan mengganti kata sandi secara berkala."
                      ) : (
                        "Akun ini belum memiliki kata sandi. Buat satu untuk login manual."
                      )}
                    </p>
                  </div>
                  {!formPw && (
                    <button className={styles.btnOutline} onClick={() => { setFormPw(true); setPesanPw(""); }}>
                      {data.punya_password ? "Ubah Kata Sandi" : "Buat Kata Sandi"}
                    </button>
                  )}
                </div>

                {formPw && (
                  <div className={styles.pwForm}>
                    {data.punya_password && (
                      <input
                        type="password"
                        className={styles.input}
                        placeholder="Kata sandi lama"
                        autoComplete="current-password"
                        value={lama}
                        onChange={(e) => setLama(e.target.value)}
                      />
                    )}
                    <input
                      type="password"
                      className={styles.input}
                      placeholder="Kata sandi baru (min. 8 karakter)"
                      autoComplete="new-password"
                      value={baru}
                      onChange={(e) => setBaru(e.target.value)}
                    />
                    <input
                      type="password"
                      className={styles.input}
                      placeholder="Ulangi kata sandi baru"
                      autoComplete="new-password"
                      value={ulang}
                      onChange={(e) => setUlang(e.target.value)}
                    />
                    <div className={styles.pwActions}>
                      <button className={styles.btnOutline} disabled={savingPw} onClick={() => setFormPw(false)}>
                        Batal
                      </button>
                      <button className={styles.btnSave} disabled={savingPw} onClick={ubahPassword}>
                        {savingPw ? "Menyimpan..." : "Simpan Kata Sandi"}
                      </button>
                    </div>
                  </div>
                )}
                {pesanPw && <p className={styles.cardDesc}>{pesanPw}</p>}
              </div>

              
            </>
          )}
        </div>
      </section>
    </main>
  );
}