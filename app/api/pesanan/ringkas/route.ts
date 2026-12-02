// app/api/pesanan/ringkas/route.ts
import { NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { getUserEmail } from "@/lib/session";

export async function GET() {
  const email = await getUserEmail();
  if (!email) return NextResponse.json({ message: "Belum masuk" }, { status: 401 });

  const batas = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  // head:true = hanya menghitung baris, tidak mengunduh datanya
  const [tagihan, aktif] = await Promise.all([
    supabase
      .from("pesanan")
      .select("id", { count: "exact", head: true })
      .eq("email_user", email)
      .eq("status", "menunggu")
      .gt("created_at", batas),
    supabase
      .from("pesanan")
      .select("id", { count: "exact", head: true })
      .eq("email_user", email)
      .eq("status", "dibayar")
      .neq("status_kirim", "diterima"),
  ]);

  if (tagihan.error || aktif.error) {
    console.error("GET pesanan/ringkas:", tagihan.error ?? aktif.error);
    return NextResponse.json({ message: "Gagal memuat" }, { status: 500 });
  }

  return NextResponse.json({ tagihan: tagihan.count ?? 0, aktif: aktif.count ?? 0 });
}