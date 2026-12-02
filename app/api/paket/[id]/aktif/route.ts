// app/api/paket/[id]/aktif/route.ts
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { isAdmin } from "@/lib/admin";

type Ctx = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: Ctx) {
  if (!(await isAdmin())) {
    return NextResponse.json({ message: "Tidak diizinkan" }, { status: 403 });
  }
  const { id } = await params;

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "Body tidak valid" }, { status: 400 });
  }
  if (typeof body.aktif !== "boolean") {
    return NextResponse.json({ message: "Nilai aktif tidak valid" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("produk")
    .update({ aktif: body.aktif })
    .eq("id", id)
    .eq("tipe", "paket")
    .select("id")
    .maybeSingle();

  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ message: "Paket tidak ditemukan" }, { status: 404 });

  return NextResponse.json({ ok: true, aktif: body.aktif });
}