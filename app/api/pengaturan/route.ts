import { NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { getUserEmail } from "@/lib/session";

export async function GET() {
  const email = await getUserEmail();
  if (!email) return NextResponse.json({ message: "Belum masuk" }, { status: 401 });

  const { data, error } = await supabase
    .from("users")
    .select("notif_whatsapp, notif_email, password_updated_at, password")
    .eq("email", email)
    .maybeSingle();

  if (error || !data) {
    console.error("GET pengaturan:", error);
    return NextResponse.json({ message: "Gagal memuat pengaturan" }, { status: 500 });
  }

  return NextResponse.json({
    notif_whatsapp: data.notif_whatsapp,
    notif_email: data.notif_email,
    password_updated_at: data.password_updated_at,
    punya_password: !!data.password, // false kalau daftar lewat Google, dll.
  });
}

export async function PUT(req: Request) {
  const email = await getUserEmail();
  if (!email) return NextResponse.json({ message: "Belum masuk" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  if (typeof body.notif_whatsapp !== "boolean" || typeof body.notif_email !== "boolean") {
    return NextResponse.json({ message: "Data tidak valid" }, { status: 400 });
  }

  const { error } = await supabase
    .from("users")
    .update({ notif_whatsapp: body.notif_whatsapp, notif_email: body.notif_email })
    .eq("email", email);

  if (error) {
    console.error("PUT pengaturan:", error);
    return NextResponse.json({ message: "Gagal menyimpan pengaturan" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}