// app/api/admin/profile/foto/route.ts
import { NextResponse } from "next/server";
import { mkdir, writeFile, unlink } from "fs/promises";
import path from "path";
import { supabase } from "@/lib/db";
import { getUserEmail } from "@/lib/session";

export const runtime = "nodejs";

const TIPE: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const FOLDER_URL = "/uploads/avatar";
const FOLDER_DISK = path.join(process.cwd(), "public", "uploads", "avatar");

export async function POST(req: Request) {
  const email = await getUserEmail();
  if (!email) return NextResponse.json({ message: "Belum masuk" }, { status: 401 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("foto");
  if (!(file instanceof File)) return NextResponse.json({ message: "File tidak ditemukan" }, { status: 400 });

  const ext = TIPE[file.type];
  if (!ext) return NextResponse.json({ message: "Format harus JPG, PNG, atau WebP" }, { status: 400 });
  if (file.size > 2 * 1024 * 1024) return NextResponse.json({ message: "Ukuran maksimal 2 MB" }, { status: 400 });

  // simpan file ke public/uploads/avatar
  const nama = `${email.replace(/[^a-z0-9]/gi, "_")}-${Date.now()}.${ext}`;
  try {
    await mkdir(FOLDER_DISK, { recursive: true });
    await writeFile(path.join(FOLDER_DISK, nama), Buffer.from(await file.arrayBuffer()));
  } catch (err: any) {
    console.error("upload foto:", err);
    return NextResponse.json({ message: "Gagal mengunggah foto" }, { status: 500 });
  }

  const url = `${FOLDER_URL}/${nama}`;

  // ambil foto lama (kalau ada) supaya bisa dihapus setelah yang baru tersimpan
  const { data: lama } = await supabase.from("users").select("foto").eq("email", email).maybeSingle();

  const { error } = await supabase.from("users").update({ foto: url }).eq("email", email);
  if (error) {
    console.error("simpan foto:", error);
    await unlink(path.join(FOLDER_DISK, nama)).catch(() => {});
    return NextResponse.json({ message: "Gagal menyimpan foto" }, { status: 500 });
  }

  // hapus file lama hanya kalau memang berasal dari folder ini
  const fotoLama = lama?.foto as string | null | undefined;
  if (fotoLama && fotoLama.startsWith(`${FOLDER_URL}/`)) {
    await unlink(path.join(FOLDER_DISK, path.basename(fotoLama))).catch(() => {});
  }

  return NextResponse.json({ foto: url });
}