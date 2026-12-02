// app/api/pesanan/route.ts
import { NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { getUserEmail } from "@/lib/session";

export async function GET(req: Request) {
  const email = await getUserEmail();
  if (!email) return NextResponse.json({ message: "Belum masuk" }, { status: 401 });

  const orderId = new URL(req.url).searchParams.get("order") ?? "";
  if (!orderId) return NextResponse.json({ message: "order wajib diisi" }, { status: 400 });

  // 1. Pesanan milik user yang login (kolom tabel pesanan)
  const { data: pesanan, error } = await supabase
    .from("pesanan")
    .select(
      "id, order_id, status, status_kirim, kurir, resi, subtotal, ongkir, biaya_garansi, potongan, kupon_kode, total, metode_bayar, paid_at, nama_penerima, telepon, alamat, catatan, created_at"
    )
    .eq("order_id", orderId)
    .eq("email_user", email)
    .maybeSingle();

  if (error) {
    console.error("GET pesanan:", error);
    return NextResponse.json({ message: "Gagal memuat pesanan" }, { status: 500 });
  }
  if (!pesanan) return NextResponse.json({ message: "Pesanan tidak ditemukan" }, { status: 404 });

  // 2. Item pesanan (kolom tabel pesanan_item)
  const { data: items, error: errItem } = await supabase
    .from("pesanan_item")
    .select("nama, varian, ukuran, harga, jumlah")
    .eq("pesanan_id", pesanan.id)
    .order("id", { ascending: true });

  if (errItem) {
    console.error("GET pesanan_item:", errItem);
    return NextResponse.json({ message: "Gagal memuat item pesanan" }, { status: 500 });
  }

  const { id: _id, ...hasil } = pesanan;
  return NextResponse.json({
    ...hasil,
    pesanan_item: (items ?? []).map((i) => ({
      ...i,
      subtotal: i.harga * i.jumlah,
    })),
  });
}