import { NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { isAdmin } from "@/lib/admin";

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ message: "Tidak diizinkan" }, { status: 403 });
  }

  const { data: pesanan, error } = await supabase
    .from("pesanan")
    .select("id, order_id, status, status_kirim, kurir, resi, subtotal, ongkir, total, metode_bayar, nama_penerima, telepon, alamat, created_at")
    .in("status", ["menunggu", "dibayar"])
    .order("created_at", { ascending: false })
    .limit(300);

  if (error) {
    console.error("GET admin/pesanan:", error);
    return NextResponse.json({ message: "Gagal memuat pesanan" }, { status: 500 });
  }

  const ids = (pesanan ?? []).map((p) => p.id);
  const itemsByPesanan: Record<number, any[]> = {};

  if (ids.length > 0) {
    const { data: items, error: errItem } = await supabase
      .from("pesanan_item")
      .select("pesanan_id, nama, varian, ukuran, jumlah")
      .in("pesanan_id", ids)
      .order("id", { ascending: true });

    if (errItem) {
      console.error("GET admin pesanan_item:", errItem);
      return NextResponse.json({ message: "Gagal memuat item" }, { status: 500 });
    }
    for (const it of items ?? []) (itemsByPesanan[it.pesanan_id] ||= []).push(it);
  }

  return NextResponse.json(
    (pesanan ?? []).map((p) => ({ ...p, items: itemsByPesanan[p.id] ?? [] }))
  );
}