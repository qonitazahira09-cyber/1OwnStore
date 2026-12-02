// app/api/admin/pengaturan/route.ts
import { NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { isAdmin } from "@/lib/admin";
import { KURIR } from "@/lib/kurir"; // BARU

const KODE_VALID = KURIR.map((k) => k.code) as string[]; // BARU (menggantikan const KURIR lama)
const COLUMNS = "nama_toko, pic, telepon, alamat, catatan_kurir, kurir_aktif";

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ message: "Tidak diizinkan" }, { status: 403 });
  }

  const { data, error } = await supabase
    .from("pengaturan_toko")
    .select(COLUMNS)
    .eq("id", 1)
    .single();

  if (error) {
    console.error("GET admin/pengaturan:", error);
    return NextResponse.json({ message: "Gagal memuat pengaturan" }, { status: 500 });
  }

  // BARU: buang kode kurir lama (mis. "Paxel") supaya hitungan "x Aktif" benar
  return NextResponse.json({
    ...data,
    kurir_aktif: (data.kurir_aktif ?? []).filter((k: string) => KODE_VALID.includes(k)),
  });
}

export async function PUT(req: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ message: "Tidak diizinkan" }, { status: 403 });
  }

  const b = await req.json();
  const text = (v: unknown) => String(v ?? "").trim();
  const kurir_aktif = (Array.isArray(b.kurir_aktif) ? b.kurir_aktif : []).filter((k: string) =>
    KODE_VALID.includes(k) // BARU: sebelumnya KURIR.includes(k)
  );

  if (!text(b.nama_toko) || !text(b.alamat)) {
    return NextResponse.json({ message: "Nama toko dan alamat wajib diisi" }, { status: 400 });
  }
  if (kurir_aktif.length === 0) {
    return NextResponse.json({ message: "Aktifkan minimal satu kurir" }, { status: 400 });
  }

  const { error } = await supabase
    .from("pengaturan_toko")
    .update({
      nama_toko: text(b.nama_toko),
      pic: text(b.pic),
      telepon: text(b.telepon),
      alamat: text(b.alamat),
      catatan_kurir: text(b.catatan_kurir),
      kurir_aktif,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);

  if (error) {
    console.error("PUT admin/pengaturan:", error);
    return NextResponse.json({ message: "Gagal menyimpan pengaturan" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}