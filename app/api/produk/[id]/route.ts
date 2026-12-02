// app/api/produk/[id]/route.ts
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { bodyToRow, rowToProduct } from "@/lib/produk";
import { isAdmin } from "@/lib/admin";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const { data, error } = await supabase.from("produk").select("*").eq("id", id).maybeSingle();
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ message: "Produk tidak ditemukan" }, { status: 404 });
  return NextResponse.json(rowToProduct(data));
}

export async function PUT(req: Request, { params }: Ctx) {
  if (!(await isAdmin())) {
    return NextResponse.json({ message: "Tidak diizinkan" }, { status: 403 });
  }
  const { id } = await params;
  const row = bodyToRow(await req.json());

  const { data, error } = await supabase
    .from("produk")
    .update(row)
    .eq("id", id)
    .eq("tipe", "satuan") // paket diubah lewat /api/paket
    .select()
    .maybeSingle();

  if (error) {
    const msg = error.code === "23505" ? "SKU sudah dipakai produk lain" : error.message;
    return NextResponse.json({ message: msg }, { status: 400 });
  }
  if (!data) return NextResponse.json({ message: "Produk tidak ditemukan" }, { status: 404 });
  return NextResponse.json(rowToProduct(data));
}

export async function DELETE(_req: Request, { params }: Ctx) {
  if (!(await isAdmin())) {
    return NextResponse.json({ message: "Tidak diizinkan" }, { status: 403 });
  }
  const { id } = await params;
  const { error } = await supabase.from("produk").delete().eq("id", id).eq("tipe", "satuan");
  if (error) {
    // 23503 = masih dipakai sebagai isi paket (on delete restrict)
    const msg =
      error.code === "23503"
        ? "Produk ini dipakai sebagai isi paket. Keluarkan dari paket dulu."
        : error.message;
    return NextResponse.json({ message: msg }, { status: error.code === "23503" ? 409 : 500 });
  }
  return NextResponse.json({ ok: true });
}