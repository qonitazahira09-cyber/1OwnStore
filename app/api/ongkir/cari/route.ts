// app/api/ongkir/cari/route.ts
import { NextResponse } from "next/server";
import { getUserEmail } from "@/lib/session";
import { cariTujuan } from "@/lib/rajaongkir";

export async function GET(req: Request) {
  const email = await getUserEmail();
  if (!email) return NextResponse.json({ message: "Belum masuk" }, { status: 401 });

  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 60);
  if (q.length < 3) return NextResponse.json({ hasil: [] });

  try {
    return NextResponse.json({ hasil: await cariTujuan(q) });
  } catch {
    return NextResponse.json({ message: "Gagal mencari tujuan" }, { status: 502 });
  }
}