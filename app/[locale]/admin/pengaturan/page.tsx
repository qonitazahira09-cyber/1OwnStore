"use client";

import { useEffect, useState } from "react";
import styles from "./pengaturan.module.css";

interface Settings {
  nama_toko: string;
  pic: string;
  telepon: string;
  alamat: string;
  catatan_kurir: string;
  kurir_aktif: string[];
}

const KURIR = [
  { code: "JNE", name: "JNE Express", desc: "YES, Reguler, OKE" },
  { code: "J&T", name: "J&T Express", desc: "EZ, Support Cash On Delivery" },
  { code: "Paxel", name: "Paxel Sameday", desc: "Cold Chain / Frozen & Buah Apel" },
  { code: "POS", name: "POS Indonesia", desc: "Pos Reguler & Kilat Khusus" },
];

export default function PengaturanToko() {
  const [form, setForm] = useState<Settings | null>(null);
  const [saved, setSaved] = useState<Settings | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/admin/pengaturan")
      .then((r) => {
        if (!r.ok) throw new Error("Gagal memuat pengaturan");
        return r.json();
      })
      .then((d: Settings) => {
        setForm(d);
        setSaved(d);
      })
      .catch((e) => setMsg({ ok: false, text: e.message }));
  }, []);

  if (!form || !saved) {
    return <div className={styles.wrapper}>{msg ? msg.text : "Memuat data..."}</div>;
  }

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);

  const set = (key: keyof Settings, value: string) => {
    setForm({ ...form, [key]: value });
    setMsg(null);
  };

  const toggleKurir = (code: string) => {
    const aktif = form.kurir_aktif.includes(code)
      ? form.kurir_aktif.filter((k) => k !== code)
      : [...form.kurir_aktif, code];
    setForm({ ...form, kurir_aktif: aktif });
    setMsg(null);
  };

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/pengaturan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.message || "Gagal menyimpan pengaturan");
      setSaved(form);
      setMsg({ ok: true, text: "Perubahan tersimpan." });
    } catch (e: any) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Pengaturan Toko &amp; Pengiriman</h1>
          <p className={styles.subtitle}>Kelola alamat asal toko di Malang dan pilihan kurir.</p>
        </div>
        <div className={styles.actions}>
          <button type="button" className={styles.btnGhost} disabled={!dirty || saving} onClick={() => { setForm(saved); setMsg(null); }}>
            Reset
          </button>
          <button type="button" className={styles.btnPrimary} disabled={!dirty || saving} onClick={handleSave}>
            {saving ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
        </div>
      </div>

      {msg && <div className={msg.ok ? styles.msgOk : styles.msgErr}>{msg.text}</div>}

      <div className={styles.grid}>
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Alamat Asal Toko (Origin Malang)</h2>
          <p className={styles.muted}>Titik kalkulasi ongkos kirim produk 1OwnStore</p>

          <Field label="Nama Toko Resmi">
            <input className={styles.input} value={form.nama_toko} onChange={(e) => set("nama_toko", e.target.value)} />
          </Field>
          <div className={styles.row}>
            <Field label="PIC Gudang">
              <input className={styles.input} value={form.pic} onChange={(e) => set("pic", e.target.value)} />
            </Field>
            <Field label="Nomor Kontak">
              <input className={styles.input} inputMode="tel" value={form.telepon} onChange={(e) => set("telepon", e.target.value)} />
            </Field>
          </div>
          <Field label="Alamat Lengkap Sentra Operasional">
            <textarea className={styles.input} rows={3} value={form.alamat} onChange={(e) => set("alamat", e.target.value)} />
          </Field>
          <Field label="Catatan Penjemputan Kurir">
            <input className={styles.input} value={form.catatan_kurir} onChange={(e) => set("catatan_kurir", e.target.value)} />
          </Field>
        </section>

        <section className={styles.card}>
          <div className={styles.cardHead}>
            <div>
              <h2 className={styles.cardTitle}>Jasa Kurir &amp; Ekspedisi</h2>
              <p className={styles.muted}>Layanan aktif di halaman checkout pembeli</p>
            </div>
            <span className={styles.count}>{form.kurir_aktif.length} Aktif</span>
          </div>

          {KURIR.map((k) => {
            const on = form.kurir_aktif.includes(k.code);
            return (
              <div key={k.code} className={styles.courier}>
                <span className={styles.code}>{k.code}</span>
                <div className={styles.courierText}>
                  <strong>{k.name}</strong>
                  <span className={styles.muted}>{k.desc}</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={k.name}
                  className={on ? `${styles.switch} ${styles.switchOn}` : styles.switch}
                  onClick={() => toggleKurir(k.code)}
                />
              </div>
            );
          })}
        </section>
      </div>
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