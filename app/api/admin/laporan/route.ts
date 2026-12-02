import { NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { isAdmin } from "@/lib/admin";

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ message: "Tidak diizinkan" }, { status: 403 });
  }

  const { data: pesanan, error } = await supabase
    .from("pesanan")
    .select("id, order_id, total, metode_bayar, nama_penerima, created_at, paid_at")
    .eq("status", "dibayar")
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    console.error("GET admin/laporan:", error);
    return NextResponse.json({ message: "Gagal memuat laporan" }, { status: 500 });
  }

  const ids = (pesanan ?? []).map((p) => p.id);
  const itemsByPesanan: Record<number, any[]> = {};

  if (ids.length > 0) {
    const { data: items, error: errItem } = await supabase
      .from("pesanan_item")
      .select("pesanan_id, nama, jumlah, subtotal")
      .in("pesanan_id", ids);

    if (errItem) {
      console.error("GET admin/laporan item:", errItem);
      return NextResponse.json({ message: "Gagal memuat item" }, { status: 500 });
    }
    for (const it of items ?? []) (itemsByPesanan[it.pesanan_id] ||= []).push(it);
  }

  return NextResponse.json(
    (pesanan ?? []).map(({ id, ...p }) => ({ ...p, items: itemsByPesanan[id] ?? [] }))
  );
}