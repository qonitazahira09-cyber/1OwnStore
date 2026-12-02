// app/api/ulasan/route.ts
import { NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { getUserEmail } from "@/lib/session";

const PER_PAGE = 5;
const CHIPS = [
  "Renyah Maksimal",
  "Rasa Otentik Batu",
  "Cocok Buat Buah Tangan",
  "Manis–Asam Seimbang",
];

const bad = (message: string, status = 400) => NextResponse.json({ message }, { status });

/** Nama disamarkan: "Dian Puspitasari" -> "Dian P." */
function samarkan(nama: string) {
  const p = nama.trim().split(/\s+/).filter(Boolean);
  if (p.length === 0) return "Pembeli";
  return p.length === 1 ? p[0] : `${p[0]} ${p[1][0].toUpperCase()}.`;
}

/** Pernah membeli (pesanan dibayar) produk ini? Ambil varian dari pembelian itu. */
async function cekBeli(email: string, produkId: number) {
  const { data: ps } = await supabase
    .from("pesanan")
    .select("id")
    .eq("email_user", email)
    .eq("status", "dibayar"); // ubah ke .eq("status_kirim", "diterima") kalau mau lebih ketat
  const ids = (ps ?? []).map((p: any) => p.id as number);
  if (ids.length === 0) return { beli: false, varian: "" };

  const { data: it } = await supabase
    .from("pesanan_item")
    .select("varian")
    .eq("produk_id", produkId)
    .in("pesanan_id", ids)
    .limit(1);
  return it && it.length > 0
    ? { beli: true, varian: (it[0].varian as string) ?? "" }
    : { beli: false, varian: "" };
}

/* ============ GET: ringkasan + daftar ulasan ============ */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const produkId = Number(sp.get("produk"));
  if (!Number.isInteger(produkId)) return bad("produk tidak valid");

  const urut = sp.get("urut") ?? "relevan";
  const halaman = Math.max(1, Math.min(50, Number(sp.get("halaman")) || 1));
  const email = await getUserEmail(); // boleh null (pengunjung)

  const { data: rows, error } = await supabase
    .from("ulasan")
    .select("id, nama, rating, chips, teks, varian, created_at, email_user")
    .eq("produk_id", produkId)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) {
    console.error("GET ulasan:", error);
    return bad("Gagal memuat ulasan", 500);
  }
  const semua = rows ?? [];

  // Ringkasan
  const jumlah = semua.length;
  const rata = jumlah ? semua.reduce((n, r: any) => n + r.rating, 0) / jumlah : 0;
  const sebaran = [5, 4, 3, 2, 1].map((star) => ({
    star,
    percent: jumlah ? Math.round((semua.filter((r: any) => r.rating === star).length / jumlah) * 100) : 0,
  }));
  const puas = jumlah ? Math.round((semua.filter((r: any) => r.rating >= 4).length / jumlah) * 100) : 0;

  // Terjual: jumlah item pada pesanan yang sudah lunas
  let terjual = 0;
  const { data: items } = await supabase
    .from("pesanan_item")
    .select("pesanan_id, jumlah")
    .eq("produk_id", produkId);
  if (items && items.length > 0) {
    const pids = [...new Set(items.map((i: any) => i.pesanan_id as number))];
    const { data: lunas } = await supabase
      .from("pesanan")
      .select("id")
      .in("id", pids)
      .eq("status", "dibayar");
    const set = new Set((lunas ?? []).map((p: any) => p.id as number));
    terjual = items.filter((i: any) => set.has(i.pesanan_id)).reduce((n, i: any) => n + i.jumlah, 0);
  }

  // Urutan
  const diurut = [...semua];
  if (urut === "tertinggi") {
    diurut.sort((a: any, b: any) => b.rating - a.rating || +new Date(b.created_at) - +new Date(a.created_at));
  } else if (urut === "relevan") {
    diurut.sort(
      (a: any, b: any) =>
        Number(b.teks.length > 0) - Number(a.teks.length > 0) ||
        +new Date(b.created_at) - +new Date(a.created_at)
    );
  } // "terbaru": sudah terurut dari query

  // Status pengguna: boleh mengulas atau tidak
  let alasan: "belum_login" | "belum_beli" | "sudah" | null = null;
  if (!email) alasan = "belum_login";
  else if (semua.some((r: any) => r.email_user === email)) alasan = "sudah";
  else if (!(await cekBeli(email, produkId)).beli) alasan = "belum_beli";

  return NextResponse.json({
    ringkasan: { rata: Math.round(rata * 10) / 10, jumlah, terjual, puas, sebaran },
    ulasan: diurut.slice(0, halaman * PER_PAGE).map((r: any) => ({
      id: r.id,
      nama: r.nama,
      rating: r.rating,
      chips: r.chips ?? [],
      teks: r.teks,
      varian: r.varian,
      waktu: r.created_at,
      milikku: !!email && r.email_user === email,
    })),
    total: jumlah,
    alasan,
  });
}

/* ============ POST: tulis ulasan ============ */
export async function POST(req: Request) {
  const email = await getUserEmail();
  if (!email) return bad("Belum masuk", 401);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return bad("Body tidak valid");
  }

  const produkId = Number(body.produkId);
  const rating = Number(body.rating);
  if (!Number.isInteger(produkId)) return bad("produk tidak valid");
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return bad("Rating harus 1 sampai 5");

  const chips = Array.isArray(body.chips)
    ? [...new Set(body.chips.filter((c: any) => CHIPS.includes(c)))]
    : [];
  const teks = String(body.teks ?? "").trim().slice(0, 1000);

  const { beli, varian } = await cekBeli(email, produkId);
  if (!beli) return bad("Hanya pembeli produk ini yang bisa mengulas", 403);

  const { data: u } = await supabase.from("users").select("nama").eq("email", email).maybeSingle();
  const nama = samarkan(u?.nama || email.split("@")[0]);

  const { error } = await supabase.from("ulasan").insert({
    produk_id: produkId,
    email_user: email,
    nama,
    rating,
    chips,
    teks,
    varian,
  });
  if (error) {
    if (error.code === "23505") return bad("Kamu sudah mengulas produk ini", 409);
    console.error("POST ulasan:", error);
    return bad("Gagal menyimpan ulasan", 500);
  }
  return NextResponse.json({ ok: true });
}

/* ============ DELETE: hapus ulasan milik sendiri ============ */
export async function DELETE(req: Request) {
  const email = await getUserEmail();
  if (!email) return bad("Belum masuk", 401);

  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id)) return bad("id tidak valid");

  const { error } = await supabase.from("ulasan").delete().eq("id", id).eq("email_user", email);
  if (error) return bad("Gagal menghapus ulasan", 500);
  return NextResponse.json({ ok: true });
}