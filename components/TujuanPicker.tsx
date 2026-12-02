"use client";

import { useEffect, useState } from "react";

export type Tujuan = { id: number; label: string };

export default function TujuanPicker({
  value,
  onChange,
}: {
  value: Tujuan | null;
  onChange: (t: Tujuan | null) => void;
}) {
  const [q, setQ] = useState(value?.label ?? "");
  const [hasil, setHasil] = useState<Tujuan[]>([]);
  const [mencari, setMencari] = useState(false);

  useEffect(() => {
    if (value || q.trim().length < 3) {
      setHasil([]);
      return;
    }
    const t = setTimeout(async () => {
      setMencari(true);
      try {
        const res = await fetch(`/api/ongkir/cari?q=${encodeURIComponent(q.trim())}`, { cache: "no-store" });
        const j = await res.json();
        setHasil(res.ok ? j.hasil ?? [] : []);
      } catch {
        setHasil([]);
      } finally {
        setMencari(false);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [q, value]);

  return (
    <div>
      <input
        value={q}
        onChange={(e) => {
          if (value) onChange(null);
          setQ(e.target.value);
        }}
        placeholder="Ketik minimal 3 huruf, mis. Sukolilo"
        autoComplete="off"
        style={{ width: "100%" }}
      />
      {mencari && <small>Mencari...</small>}
      {hasil.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0, margin: "4px 0 0", border: "1px solid #e5e7eb", borderRadius: 8, maxHeight: 200, overflowY: "auto", background: "#fff" }}>
          {hasil.map((h) => (
            <li key={h.id}>
              <button
                type="button"
                style={{ width: "100%", textAlign: "left", padding: "8px 10px", background: "none", border: 0, cursor: "pointer" }}
                onClick={() => {
                  onChange(h);
                  setQ(h.label);
                  setHasil([]);
                }}
              >
                {h.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      {value && <small>✓ Tujuan dipilih</small>}
    </div>
  );
}