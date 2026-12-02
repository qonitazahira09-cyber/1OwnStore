// app/api/pesanan/token/route.ts
import { NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { getUserEmail } from "@/lib/session";

const BATAS_MS = 24 * 60 * 60 * 1000;

export async function GET(req: Request) {
  const email = await getUserEmail();
  if (!email) return NextResponse.json({ message: "Belum masuk" }, { status: 401 });

  const orderId = new URL(req.url).searchParams.get("order") ?? "";

  const { data: p, error } = await supabase
    .from("pesanan")
    .select("status, snap_token, created_at")
    .eq("order_id", orderId)
    .eq("email_user", email) // hanya milik sendiri
    .maybeSingle();

  if (error) {
    console.error("GET pesanan/token:", error);
    return NextResponse.json({ message: "Gagal memuat" }, { status: 500 });
  }
  if (!p) return NextResponse.json({ message: "Pesanan tidak ditemukan" }, { status: 404 });
  if (p.status !== "menunggu")
    return NextResponse.json({ message: "Pesanan ini tidak menunggu pembayaran" }, { status: 409 });
  if (Date.now() - new Date(p.created_at).getTime() > BATAS_MS)
    return NextResponse.json({ message: "Batas waktu pembayaran sudah lewat" }, { status: 410 });
  if (!p.snap_token)
    return NextResponse.json({ message: "Token pembayaran tidak tersedia, buat pesanan baru dari keranjang" }, { status: 404 });

  return NextResponse.json({ token: p.snap_token });
}