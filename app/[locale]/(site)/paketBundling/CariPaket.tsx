"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "@/i18n/routing";

export default function CariPaket({
  penerima,
  filter,
  q,
}: {
  penerima?: string;
  filter?: string;
  q: string;
}) {
  const router = useRouter();
  const [nilai, setNilai] = useState(q);
  const [pending, startTransition] = useTransition();
  const pertama = useRef(true);

  // sinkron kalau URL berubah dari luar (klik sidebar, reset, dll)
  useEffect(() => {
    setNilai((sekarang) => (sekarang.trim() === q ? sekarang : q));
  }, [q]);

  function pergi(kata: string) {
    const sp = new URLSearchParams();
    if (penerima) sp.set("penerima", penerima);
    if (filter) sp.set("filter", filter);
    if (kata.trim()) sp.set("q", kata.trim());
    const s = sp.toString();
    startTransition(() => {
      router.replace(s ? `/paketBundling?${s}` : "/paketBundling", { scroll: false });
    });
  }

  // pencarian otomatis saat mengetik (debounce 500ms)
  useEffect(() => {
    if (pertama.current) {
      pertama.current = false;
      return;
    }
    if (nilai.trim() === q) return;
    const t = setTimeout(() => pergi(nilai), 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nilai]);

  return (
    <form
      className="search-bar"
      onSubmit={(e) => {
        e.preventDefault();
        pergi(nilai);
      }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <circle cx="11" cy="11" r="7" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
      <input
        type="text"
        name="q"
        value={nilai}
        maxLength={60}
        onChange={(e) => setNilai(e.target.value)}
        placeholder="Mau kirim bingkisan untuk siapa hari ini?"
      />
      <button type="submit" className="search-cta" disabled={pending}>
        {pending ? "..." : "Cari"}
      </button>
    </form>
  );
}