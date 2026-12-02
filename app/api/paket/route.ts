// app/api/paket/route.ts
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { isAdmin } from "@/lib/admin";
import { listPaket, validasiPaket } from "@/lib/paket";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await listPaket());
  } catch (e) {
    console.error("GET paket:", e);
    return NextResponse.json({ message: "Gagal memuat paket" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ message: "Tidak diizinkan" }, { status: 403 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "Body tidak valid" }, { status: 400 });
  }

  const v = await validasiPaket(body);
  if (!v.ok) return NextResponse.json({ message: v.pesan }, { status: 400 });

  // stok awal 0; dihitung otomatis oleh trigger begitu isi paket dimasukkan
  const { data: baru, error } = await supabase
    .from("produk")
    .insert({ ...v.row, stock: 0, status: "Habis" })
    .select("id")
    .single();
  if (error || !baru) {
    const msg = error?.code === "23505" ? "SKU sudah dipakai produk lain" : error?.message ?? "Gagal menyimpan";
    return NextResponse.json({ message: msg }, { status: 400 });
  }

  const { error: errIsi } = await supabase
    .from("paket_isi")
    .insert(v.isi.map((i) => ({ paket_id: baru.id, produk_id: i.produkId, jumlah: i.jumlah })));
  if (errIsi) {
    await supabase.from("produk").delete().eq("id", baru.id); // batalkan, jangan sisakan paket kosong
    return NextResponse.json({ message: "Gagal menyimpan isi paket" }, { status: 400 });
  }

  const [paket] = await listPaket(String(baru.id));
  return NextResponse.json(paket, { status: 201 });
}