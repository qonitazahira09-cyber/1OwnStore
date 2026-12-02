"use client";

import { useState } from "react";
import styles from "./masuk.module.css";
import { Link } from "@/i18n/routing";
import { signIn } from "next-auth/react";

export default function LoginPage() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Gagal masuk");
      }

      setMessage("Berhasil masuk!");
      // UBAH: pakai tujuan dari server (admin -> /id/admin, user -> profile)
      window.location.href = data.redirectTo ?? "/id/profile/biodataProfile";
    } catch (err: any) {
      setMessage(err.message || "Gagal terhubung ke server");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        {/* Panel kiri - logo */}
        <div className={styles.leftPanel}>
          <img src="/foto/logo.png" alt="Own Store" className={styles.logo} />
        </div>

        {/* Panel kanan - form */}
        <div className={styles.rightPanel}>
          <Link href="/" className={styles.backButton}>
            <span aria-hidden="true">←</span> Kembali
          </Link>

          <h1 className={styles.heading}>Selamat Datang Kembali!</h1>
          <p className={styles.eyebrow}>
            Masuk untuk lanjut belanja dan cek pesananmu.
          </p>

          {message && (
            <p
              className={
                message.includes("Berhasil")
                  ? styles.messageSuccess
                  : styles.messageError
              }
            >
              {message}
            </p>
          )}

          <form className={styles.form} onSubmit={handleSubmit}>
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="Masukkan email"
              className={styles.input}
              required
            />
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Masukkan kata sandi"
              className={styles.input}
              required
            />

            <Link href="/lupaPw" className={styles.signupTextL}>
              Lupa Password?
            </Link>

            <button
              type="submit"
              className={styles.loginButton}
              disabled={loading}
            >
              {loading ? "Memproses..." : "Masuk"}
            </button>
          </form>

          <div className={styles.divider}>
            <span className={styles.dividerLine} />
            <span className={styles.dividerText}>ATAU</span>
            <span className={styles.dividerLine} />
          </div>

          <button
            type="button"
            className={styles.googleButton}
            aria-label="Masuk dengan Google"
            // UBAH: lewat after-login supaya admin dialihkan ke dashboard
            onClick={() => signIn("google", { callbackUrl: "/id/after-login" })}
          >
            <GoogleIcon />
            <span>Lanjutkan dengan Google</span>
          </button>

          <p className={styles.signupText}>
            Belum punya akun?{" "}
            <Link href="/daftar" className={styles.signupLink}>
              Daftar
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.6-6 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.7 6 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.5 16 18.9 13 24 13c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.7 6 29.6 4 24 4c-7.5 0-14 4.2-17.7 10.7z" />
      <path fill="#4CAF50" d="M24 44c5.5 0 10.5-1.9 14.3-5.1l-6.6-5.6c-2 1.5-4.6 2.5-7.6 2.5-5.2 0-9.6-3.4-11.2-8.1l-6.6 5.1C9.9 39.6 16.4 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4 5.4l6.6 5.6c-.5.4 7.1-5.2 7.1-15.5 0-1.2-.1-2.4-.4-3.5z" />
    </svg>
  );
}