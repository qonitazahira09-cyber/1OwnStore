import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { supabase } from "@/lib/db";
import { getUserEmail } from "@/lib/session";

export async function POST(req: Request) {
  const email = await getUserEmail();
  if (!email) return NextResponse.json({ message: "Belum masuk" }, { status: 401 });

  const { lama, baru } = await req.json().catch(() => ({}));
  if (typeof baru !== "string" || baru.length < 8) {
    return NextResponse.json({ message: "Kata sandi baru minimal 8 karakter" }, { status: 400 });
  }

  const { data: user } = await supabase.from("users").select("password").eq("email", email).maybeSingle();
  if (!user) return NextResponse.json({ message: "Akun tidak ditemukan" }, { status: 404 });

  if (user.password) {
    const cocok = typeof lama === "string" && (await bcrypt.compare(lama, user.password));
    if (!cocok) return NextResponse.json({ message: "Kata sandi lama salah" }, { status: 400 });
  }

  const { error } = await supabase
    .from("users")
    .update({ password: await bcrypt.hash(baru, 10), password_updated_at: new Date().toISOString() })
    .eq("email", email);

  if (error) {
    console.error("POST password:", error);
    return NextResponse.json({ message: "Gagal mengubah kata sandi" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}