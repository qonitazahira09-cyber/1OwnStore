"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./profile.module.css";

interface Profile {
  email: string;
  nama_depan: string;
  nama_belakang: string;
  foto: string | null;
  password_updated_at: string | null;
  punya_password: boolean;
}
type Msg = { ok: boolean; text: string } | null;

const tgl = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

export default function ProfileAdmin() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [data, setData] = useState<Profile | null>(null);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  const [lama, setLama] = useState("");
  const [baru, setBaru] = useState("");
  const [ulang, setUlang] = useState("");
  const [savingPw, setSavingPw] = useState(false);
  const [msgPw, setMsgPw] = useState<Msg>(null);

  async function muat() {
    try {
      const r = await fetch("/api/admin/profile", { cache: "no-store" });
      if (!r.ok) throw new Error("Gagal memuat profil");
      setData(await r.json());
    } catch (e: any) {
      setMsg({ ok: false, text: e.message });
    }
  }

  useEffect(() => {
    muat();
  }, []);

  if (!data) {
    return <div className={styles.wrapper}>{msg ? msg.text : "Memuat data..."}</div>;
  }

  const inisial = ((data.nama_depan?.[0] ?? data.email[0] ?? "A") + (data.nama_belakang?.[0] ?? "")).toUpperCase();

  async function ganti(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append("foto", file);
      const r = await fetch("/api/admin/profile/foto", { method: "POST", body: fd });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || "Gagal mengunggah foto");
      setData((p) => (p ? { ...p, foto: d.foto } : p));
      setMsg({ ok: true, text: "Foto diperbarui." });
      // beri tahu header admin supaya avatar di pojok kanan atas ikut berubah
      window.dispatchEvent(new Event("profile-updated"));
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setUploading(false);
    }
  }

  async function ubahPassword() {
    setMsgPw(null);
    if (baru.length < 8) return setMsgPw({ ok: false, text: "Kata sandi baru minimal 8 karakter." });
    if (baru !== ulang) return setMsgPw({ ok: false, text: "Konfirmasi kata sandi tidak sama." });

    setSavingPw(true);
    try {
      const r = await fetch("/api/admin/profil/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lama, baru }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || "Gagal mengubah kata sandi");
      setLama("");
      setBaru("");
      setUlang("");
      await muat();
      setMsgPw({ ok: true, text: "Kata sandi berhasil diubah." });
    } catch (e: any) {
      setMsgPw({ ok: false, text: e.message });
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <h1 className={styles.title}>Profil Saya</h1>
        <p className={styles.subtitle}>Kelola foto, email, dan kata sandi akun admin.</p>
      </div>

      {/* ===== Foto & Email ===== */}
      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Informasi Akun</h2>
        {msg && <div className={msg.ok ? styles.msgOk : styles.msgErr}>{msg.text}</div>}

        <div className={styles.profileRow}>
          <div className={styles.avatarWrap}>
            {data.foto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.foto} alt="Foto profil" className={styles.avatar} />
            ) : (
              <div className={`${styles.avatar} ${styles.avatarFallback}`}>{inisial}</div>
            )}
            <button
              type="button"
              className={styles.avatarEdit}
              aria-label="Ganti foto"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? "…" : "✎"}
            </button>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={ganti} />
          </div>

          <div className={styles.fields}>
            <Field label="Email">
              <input className={styles.input} value={data.email} disabled />
            </Field>
            <p className={styles.hint}>Klik ikon pensil pada foto untuk menggantinya (PNG, JPG, atau WebP).</p>
          </div>
        </div>
      </section>

      {/* ===== Ganti Kata Sandi ===== */}
      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Ganti Kata Sandi</h2>
        <p className={styles.muted}>
          {data.password_updated_at
            ? `Terakhir diperbarui ${tgl(data.password_updated_at)}.`
            : data.punya_password
            ? "Disarankan mengganti kata sandi secara berkala."
            : "Akun ini belum memiliki kata sandi."}
        </p>
        {msgPw && <div className={msgPw.ok ? styles.msgOk : styles.msgErr}>{msgPw.text}</div>}

        <div className={styles.pwGrid}>
          {data.punya_password && (
            <Field label="Kata sandi lama">
              <input type="password" autoComplete="current-password" className={styles.input} value={lama} onChange={(e) => setLama(e.target.value)} />
            </Field>
          )}
          <Field label="Kata sandi baru">
            <input type="password" autoComplete="new-password" className={styles.input} value={baru} onChange={(e) => setBaru(e.target.value)} />
          </Field>
          <Field label="Ulangi kata sandi baru">
            <input type="password" autoComplete="new-password" className={styles.input} value={ulang} onChange={(e) => setUlang(e.target.value)} />
          </Field>
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.btnPrimary}
            disabled={savingPw || !baru || !ulang}
            onClick={ubahPassword}
          >
            {savingPw ? "Menyimpan..." : "Ubah Kata Sandi"}
          </button>
        </div>
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      {children}
    </label>
  );
}