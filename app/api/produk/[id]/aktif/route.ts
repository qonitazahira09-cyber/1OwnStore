import { NextResponse } from "next/server";
import { supabase } from "@/lib/db";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  if (typeof body.aktif !== "boolean") {
    return NextResponse.json({ message: "Data tidak valid" }, { status: 400 });
  }

  const { error } = await supabase
    .from("produk")
    .update({ aktif: body.aktif })
    .eq("id", id);

  if (error) {
    console.error("PATCH aktif:", error);
    return NextResponse.json({ message: "Gagal mengubah status produk" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}