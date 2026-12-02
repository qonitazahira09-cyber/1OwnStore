"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/routing";

export default function AddToCartButton({
  produkId,
  perluPilih,
  habis,
}: {
  produkId: number | string;
  perluPilih: boolean; // true kalau produk punya varian / ukuran
  habis: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);

  async function onClick() {
    if (busy || habis) return;

    // Ada pilihan varian/ukuran: buka halaman detail untuk memilih
    if (perluPilih) {
      router.push(`/katalog/${produkId}`);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/keranjang", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ produkId: Number(produkId), varian: "", ukuran: "", jumlah: 1 }),
      });
      if (res.status === 401) {
        router.push("/masuk");
        return;
      }
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(j.message || "Gagal menambah ke keranjang");
        return;
      }
      window.dispatchEvent(new Event("cart-updated")); // badge navbar naik
      setOk(true);
      setTimeout(() => setOk(false), 1400);
    } catch {
      alert("Koneksi bermasalah, coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      className="add-btn"
      aria-label={perluPilih ? "Pilih varian" : "Tambah ke keranjang"}
      title={habis ? "Stok habis" : perluPilih ? "Pilih varian / ukuran" : "Tambah ke keranjang"}
      onClick={onClick}
      disabled={busy || habis}
      style={habis ? { opacity: 0.45, cursor: "not-allowed" } : undefined}
    >
      {ok ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
          <circle cx="9" cy="21" r="1" />
          <circle cx="20" cy="21" r="1" />
          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
        </svg>
      )}
    </button>
  );
}