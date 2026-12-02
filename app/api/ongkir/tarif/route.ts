// app/api/ongkir/tarif/route.ts
import { NextResponse } from "next/server";
import { getUserEmail } from "@/lib/session";
import { getCartItems, beratTotal, parseIds } from "@/lib/keranjang";
import { hitungOngkir } from "@/lib/rajaongkir";
import { kurirAktifKode } from "@/lib/kurirAktif"; // BARU

export async function POST(req: Request) {
  const email = await getUserEmail();
  if (!email) return NextResponse.json({ message: "Belum masuk" }, { status: 401 });

  const origin = Number(process.env.RAJAONGKIR_ORIGIN_ID);
  if (!Number.isInteger(origin) || origin <= 0)
    return NextResponse.json({ message: "Asal pengiriman belum diatur" }, { status: 500 });

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "Body tidak valid" }, { status: 400 });
  }

  const ids = parseIds(Array.isArray(body.items) ? body.items.join(",") : null);
  const tujuan = Number(body.tujuan);
  if (ids.length === 0 || !Number.isInteger(tujuan) || tujuan <= 0)
    return NextResponse.json({ message: "Data tidak lengkap" }, { status: 400 });

  try {
    const items = await getCartItems(email, ids); // hanya milik user ini
    if (items.length === 0)
      return NextResponse.json({ message: "Item tidak ditemukan" }, { status: 404 });

    // BARU: ambil kurir yang diaktifkan admin
    const kurir = await kurirAktifKode();
    if (kurir.length === 0)
      return NextResponse.json({ message: "Belum ada kurir yang aktif" }, { status: 503 });

    const berat = beratTotal(items);
    const opsi = await hitungOngkir(origin, tujuan, berat, kurir.join(":")); // BARU: sebelumnya KURIR_DIPAKAI
    return NextResponse.json({ berat, opsi });
  } catch (e) {
    console.error("POST ongkir/tarif:", e);
    return NextResponse.json({ message: "Gagal menghitung ongkir" }, { status: 502 });
  }
}