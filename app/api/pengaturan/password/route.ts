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

  const { data: user, error } = await supabase
    .from("users")
    .select("password")
    .eq("email", email)
    .maybeSingle();

  if (error || !user) {
    return NextResponse.json({ message: "Akun tidak ditemukan" }, { status: 404 });
  }

  // Kalau sudah punya kata sandi, wajib verifikasi yang lama
  if (user.password) {
    const cocok = typeof lama === "string" && (await bcrypt.compare(lama, user.password));
    if (!cocok) {
      return NextResponse.json({ message: "Kata sandi lama salah" }, { status: 400 });
    }
  }

  const hash = await bcrypt.hash(baru, 10);
  const { error: errUpdate } = await supabase
    .from("users")
    .update({ password: hash, password_updated_at: new Date().toISOString() })
    .eq("email", email);

  if (errUpdate) {
    console.error("POST password:", errUpdate);
    return NextResponse.json({ message: "Gagal mengubah kata sandi" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}