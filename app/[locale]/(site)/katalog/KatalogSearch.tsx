"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/routing";

export default function KatalogSearch({
  defaultValue = "",
  kategori,
  filter,
}: {
  defaultValue?: string;
  kategori?: string;
  filter?: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState(defaultValue);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const sp = new URLSearchParams();
    if (kategori) sp.set("kategori", kategori);
    if (filter) sp.set("filter", filter);
    if (q.trim()) sp.set("q", q.trim());
    const qs = sp.toString();
    router.push(qs ? `/katalog?${qs}` : "/katalog");
  }

  return (
    <form className="search-bar" role="search" onSubmit={onSubmit}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <circle cx="11" cy="11" r="7" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
      <input
        type="text"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Mau cari camilan apa hari ini?"
        aria-label="Cari produk"
      />
      <button type="submit" className="search-cta">Cari</button>
    </form>
  );
}