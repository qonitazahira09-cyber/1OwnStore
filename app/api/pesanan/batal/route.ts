// app/api/pesanan/batal/route.ts
import { NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { getUserEmail } from "@/lib/session";

export async function POST(req: Request) {
  const email = await getUserEmail();
  if (!email) return NextResponse.json({ message: "Belum masuk" }, { status: 401 });

  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  if (!serverKey) return NextResponse.json({ message: "Konfigurasi belum siap" }, { status: 500 });

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "Body tidak valid" }, { status: 400 });
  }
  const orderId = String(body.orderId ?? "");

  const { data: p } = await supabase
    .from("pesanan")
    .select("id, status")
    .eq("order_id", orderId)
    .eq("email_user", email) // hanya milik sendiri
    .maybeSingle();
  if (!p) return NextResponse.json({ message: "Pesanan tidak ditemukan" }, { status: 404 });
  if (p.status !== "menunggu")
    return NextResponse.json({ message: "Hanya tagihan yang menunggu yang bisa dibatalkan" }, { status: 409 });

  try {
    // Batalkan juga di Midtrans supaya tidak bisa dibayar belakangan
    const authString = Buffer.from(`${serverKey.trim()}:`).toString("base64");
    const res = await fetch(`https://api.sandbox.midtrans.com/v2/${encodeURIComponent(orderId)}/cancel`, {
      method: "POST",
      headers: { Accept: "application/json", Authorization: `Basic ${authString}` },
    });
    const mt = await res.json();
    const code = String(mt.status_code ?? res.status);

    // 200 = dibatalkan; 404 = belum ada transaksi (pop-up belum pernah dipakai bayar)
    if (code !== "200" && code !== "404") {
      return NextResponse.json(
        { message: "Tidak bisa dibatalkan. Tekan Periksa Status, mungkin sudah dibayar." },
        { status: 409 }
      );
    }

    await supabase
      .from("pesanan")
      .update({ status: "dibatalkan" })
      .eq("id", p.id)
      .eq("status", "menunggu");
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Batal pesanan:", e);
    return NextResponse.json({ message: "Gagal membatalkan" }, { status: 500 });
  }
}