// app/api/pesanan/saya/route.ts
import { NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { getUserEmail } from "@/lib/session";

export async function GET(req: Request) {
  const email = await getUserEmail();
  if (!email) return NextResponse.json({ message: "Belum masuk" }, { status: 401 });

  const soloAktif = new URL(req.url).searchParams.get("aktif") === "1";

  // Tandai tagihan yang lewat 24 jam sebagai kadaluarsa
const batas = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
await supabase
  .from("pesanan")
  .update({ status: "kadaluarsa" })
  .eq("email_user", email)
  .eq("status", "menunggu")
  .lt("created_at", batas);

  let q = supabase
    .from("pesanan")
    .select("id, order_id, status, status_kirim, kurir, resi, total, metode_bayar, nama_penerima, telepon, alamat, created_at, paid_at")
    .eq("email_user", email)
    .order("created_at", { ascending: false })
    .limit(100);

  if (soloAktif) q = q.eq("status", "dibayar").neq("status_kirim", "diterima");

  const { data: pesanan, error } = await q;

    

  if (error) {
    console.error("GET pesanan/saya:", error);
    return NextResponse.json({ message: "Gagal memuat pesanan" }, { status: 500 });
  }

  const ids = (pesanan ?? []).map((p) => p.id);
  const itemsByPesanan: Record<number, any[]> = {};

  if (ids.length > 0) {
    const { data: items, error: errItem } = await supabase
      .from("pesanan_item")
      .select("pesanan_id, produk_id, nama, varian, ukuran, jumlah")
      .in("pesanan_id", ids)
      .order("id", { ascending: true });

    if (errItem) {
      console.error("GET pesanan_item:", errItem);
      return NextResponse.json({ message: "Gagal memuat item" }, { status: 500 });
    }
    for (const it of items ?? []) {
      (itemsByPesanan[it.pesanan_id] ||= []).push(it);
    }
  }

  return NextResponse.json({
    pesanan: (pesanan ?? []).map(({ id, ...p }) => ({ ...p, items: itemsByPesanan[id] ?? [] })),
  });

  
}