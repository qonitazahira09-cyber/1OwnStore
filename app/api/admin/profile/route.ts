import { NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { getUserEmail } from "@/lib/session";

export async function GET() {
  const email = await getUserEmail();
  if (!email) return NextResponse.json({ message: "Belum masuk" }, { status: 401 });

  const { data, error } = await supabase
    .from("users")
    .select("nama_depan, nama_belakang, telepon, bio, foto, password_updated_at, password")
    .eq("email", email)
    .maybeSingle();

  if (error || !data) {
    console.error("GET profile:", error);
    return NextResponse.json({ message: "Gagal memuat profile" }, { status: 500 });
  }

  return NextResponse.json({
    email,
    nama_depan: data.nama_depan ?? "",
    nama_belakang: data.nama_belakang ?? "",
    telepon: data.telepon ?? "",
    bio: data.bio ?? "",
    foto: data.foto ?? null,
    password_updated_at: data.password_updated_at,
    punya_password: !!data.password,
  });
}

export async function PUT(req: Request) {
  const email = await getUserEmail();
  if (!email) return NextResponse.json({ message: "Belum masuk" }, { status: 401 });

  const b = await req.json().catch(() => ({}));
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

  const nama_depan = str(b.nama_depan, 50);
  if (!nama_depan) return NextResponse.json({ message: "Nama depan wajib diisi" }, { status: 400 });

  const { error } = await supabase
    .from("users")
    .update({
      nama_depan,
      nama_belakang: str(b.nama_belakang, 50),
      telepon: str(b.telepon, 20),
      bio: str(b.bio, 300),
    })
    .eq("email", email);

  if (error) {
    console.error("PUT profile:", error);
    return NextResponse.json({ message: "Gagal menyimpan profile" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}