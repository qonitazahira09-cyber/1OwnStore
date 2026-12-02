"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/routing";


export default function TambahCepat({ produkId, habis }: { produkId: string; habis: boolean }) {
  const router = useRouter();
  const [proses, setProses] = useState(false);
  const [ok, setOk] = useState(false);

  async function klik() {
    if (proses || habis) return;
    setProses(true);
    try {
      const res = await fetch("/api/keranjang", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ produkId: Number(produkId), jumlah: 1 }),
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
      window.dispatchEvent(new Event("cart-updated"));
      setOk(true);
      setTimeout(() => setOk(false), 1500);
    } catch {
      alert("Koneksi bermasalah, coba lagi.");
    } finally {
      setProses(false);
    }
  }

  return (
    <button
      type="button"
      className={`add-btn ${ok ? "add-ok" : ""}`}
      aria-label={habis ? "Stok habis" : "Tambah ke keranjang"}
      onClick={klik}
      disabled={habis || proses}
    >
      {ok ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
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