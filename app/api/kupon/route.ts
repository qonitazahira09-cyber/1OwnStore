// app/api/kupon/route.ts
import { NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { getUserEmail } from "@/lib/session";
import { getCartItems, hitungTotal, parseIds } from "@/lib/keranjang";

export async function POST(req: Request) {
  const email = await getUserEmail();
  if (!email) return NextResponse.json({ message: "Belum masuk" }, { status: 401 });

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "Body tidak valid" }, { status: 400 });
  }

  const kode = String(body.kode ?? "").trim().slice(0, 30);
  const ids = parseIds(Array.isArray(body.items) ? body.items.join(",") : null);
  if (!kode || ids.length === 0)
    return NextResponse.json({ message: "Kode kupon wajib diisi" }, { status: 400 });

  try {
    const items = await getCartItems(email, ids); // hanya milik user ini
    if (items.length === 0)
      return NextResponse.json({ message: "Item tidak ditemukan" }, { status: 404 });

    const { subtotal } = hitungTotal(items);
    const { data, error } = await supabase.rpc("klaim_kupon", {
      p_kode: kode,
      p_email: email,
      p_subtotal: subtotal,
    });
    if (error) throw error;

    if (!data?.ok) return NextResponse.json(data, { status: 422 });
    return NextResponse.json(data);
  } catch (e) {
    console.error("POST kupon:", e);
    return NextResponse.json({ message: "Gagal memeriksa kupon" }, { status: 500 });
  }
}