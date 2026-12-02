import { NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { isAdmin } from "@/lib/admin";

const STATUS_KIRIM = ["dikirim", "diterima"];

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAdmin())) {
    return NextResponse.json({ message: "Tidak diizinkan" }, { status: 403 });
  }

  const { id } = await params;
  const { status_kirim, resi } = await req.json();

  if (!STATUS_KIRIM.includes(status_kirim)) {
    return NextResponse.json({ message: "Status tidak valid" }, { status: 400 });
  }
  if (status_kirim === "dikirim" && !String(resi ?? "").trim()) {
    return NextResponse.json({ message: "Nomor resi wajib diisi" }, { status: 400 });
  }

  const patch: Record<string, unknown> = { status_kirim };
  if (status_kirim === "dikirim") patch.resi = String(resi).trim();

  const { data, error } = await supabase
    .from("pesanan")
    .update(patch)
    .eq("id", id)
    .eq("status", "dibayar")
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("PATCH admin/pesanan:", error);
    return NextResponse.json({ message: "Gagal memperbarui pesanan" }, { status: 500 });
  }
  if (!data) return NextResponse.json({ message: "Pesanan belum dibayar" }, { status: 409 });

  return NextResponse.json({ ok: true });
}