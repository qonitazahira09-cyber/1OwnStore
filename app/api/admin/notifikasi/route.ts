import { NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { isAdmin } from "@/lib/admin";

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ message: "Tidak diizinkan" }, { status: 403 });
  }

  const [pesananRes, produkRes] = await Promise.all([
    supabase
      .from("pesanan")
      .select("id, order_id, nama_penerima, total, status_kirim, created_at, paid_at")
      .eq("status", "dibayar")
      .not("status_kirim", "in", "(dikirim,diterima)")
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("produk")
      .select("id, name, stock, unit, thumbnail")
      .lt("stock", 10)
      .order("stock", { ascending: true })
      .limit(10),
  ]);

  if (pesananRes.error || produkRes.error) {
    console.error("GET admin/notifikasi:", pesananRes.error ?? produkRes.error);
    return NextResponse.json({ message: "Gagal memuat notifikasi" }, { status: 500 });
  }

  // --- Ambil foto produk pertama dari tiap pesanan ---
  const pesananIds = (pesananRes.data ?? []).map((p) => p.id);
  const fotoPerPesanan = new Map<number, string | null>();

  if (pesananIds.length > 0) {
    const { data: items, error: itemErr } = await supabase
      .from("pesanan_item")
      .select("id, pesanan_id, produk_id")
      .in("pesanan_id", pesananIds)
      .order("id", { ascending: true });

    if (itemErr) console.error("GET admin/notifikasi (item):", itemErr);

    const produkIds = Array.from(
      new Set((items ?? []).map((i) => i.produk_id).filter((v): v is number => v != null))
    );

    const thumbById = new Map<number, string | null>();
    if (produkIds.length > 0) {
      const { data: produkList, error: prodErr } = await supabase
        .from("produk")
        .select("id, thumbnail")
        .in("id", produkIds);

      if (prodErr) console.error("GET admin/notifikasi (produk):", prodErr);

      for (const pr of produkList ?? []) thumbById.set(pr.id, pr.thumbnail ?? null);
    }

    // simpan foto item pertama saja untuk tiap pesanan
    for (const it of items ?? []) {
      if (!fotoPerPesanan.has(it.pesanan_id)) {
        fotoPerPesanan.set(it.pesanan_id, it.produk_id != null ? thumbById.get(it.produk_id) ?? null : null);
      }
    }
  }

  const pesanan = (pesananRes.data ?? []).map((p) => ({
    id: `p-${p.order_id}`,
    type: "pesanan" as const,
    title: "Pesanan perlu dikemas",
    desc: `${p.nama_penerima} · Rp ${p.total.toLocaleString("id-ID")}`,
    time: p.paid_at ?? p.created_at,
    href: "/admin/pesanan",
    image: fotoPerPesanan.get(p.id) ?? null,
  }));

  // id memuat jumlah stok, jadi stok yang berubah akan muncul sebagai notifikasi baru
  const stok = (produkRes.data ?? []).map((p) => ({
    id: `s-${p.id}-${p.stock}`,
    type: "stok" as const,
    title: p.stock <= 0 ? "Stok habis" : "Stok menipis",
    desc: `${p.name} · sisa ${p.stock} ${p.unit ?? "pcs"}`,
    time: new Date().toISOString(),
    href: "/admin/kelola",
    image: p.thumbnail ?? null,
  }));

  return NextResponse.json([...pesanan, ...stok]);
}