// lib/keranjang.ts
import { supabase } from "@/lib/db";

export const BIAYA_GARANSI = 1500;

type SizeRow = { label: string; price: number };

export function unitPrice(p: { price: number; sizes: SizeRow[] | null }, ukuran: string) {
  const s = (p.sizes ?? []).find((x) => x.label === ukuran);
  return s && s.price > 0 ? s.price : p.price;
}

/** Ambil item keranjang milik `email`, opsional hanya id tertentu. */
export async function getCartItems(email: string, ids?: number[]) {
  let q = supabase
    .from("keranjang")
    .select("id, varian, ukuran, jumlah, produk:produk_id (id, name, price, sizes, thumbnail, images, category, stock, berat)")
    .eq("email_user", email)
    .order("created_at", { ascending: true });

  if (ids) q = q.in("id", ids);

  const { data, error } = await q;
  if (error) throw error;

  return (data ?? [])
    .filter((row: any) => row.produk)
    .map((row: any) => {
      const p = row.produk;
      const harga = unitPrice(p, row.ukuran);
      return {
        id: row.id as number,
        produkId: p.id as number,
        nama: p.name as string,
        gambar: (p.thumbnail || p.images?.[0] || "/foto/mix.jpg") as string,
        varian: row.varian as string,
        ukuran: row.ukuran as string,
        jumlah: row.jumlah as number,
        harga,
        subtotal: harga * row.jumlah,
        stok: (p.stock ?? 0) as number,
        berat: (p.berat ?? 250) as number,
      };
    });
}

export function beratTotal(items: { berat: number; jumlah: number }[]) {
  return items.reduce((n, i) => n + i.berat * i.jumlah, 0);
}

export function hitungTotal(items: { subtotal: number }[], potongan = 0, ongkir = 0) {
  const subtotal = items.reduce((n, i) => n + i.subtotal, 0);
  const total = Math.max(0, subtotal - potongan) + ongkir + BIAYA_GARANSI;
  return { subtotal, potongan, ongkir, biayaGaransi: BIAYA_GARANSI, total };
}

/** "12,15,15,abc" -> [12, 15] */
export function parseIds(raw: string | null): number[] {
  const ids = (raw ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  return [...new Set(ids)];
}

/** Return pesan error kalau ada stok yang kurang, atau null kalau aman.
 *  Paket dipecah jadi isinya, jadi paket + satuan yang sama dihitung berbagi satu stok. */
export async function cekStok(items: { produkId: number; nama: string; jumlah: number }[]) {
  const ids = [...new Set(items.map((i) => i.produkId))];

  const { data: prods, error } = await supabase
    .from("produk")
    .select("id, tipe")
    .in("id", ids);
  if (error) throw error;
  const tipeMap = new Map((prods ?? []).map((p: any) => [p.id as number, p.tipe as string]));

  const paketIds = (prods ?? []).filter((p: any) => p.tipe === "paket").map((p: any) => p.id as number);
  let isi: { paket_id: number; produk_id: number; jumlah: number }[] = [];
  if (paketIds.length > 0) {
    const { data, error: errIsi } = await supabase
      .from("paket_isi")
      .select("paket_id, produk_id, jumlah")
      .in("paket_id", paketIds);
    if (errIsi) throw errIsi;
    isi = (data ?? []) as any;
  }

  // Kebutuhan per produk satuan
  const butuh = new Map<number, number>();
  const tambah = (id: number, n: number) => butuh.set(id, (butuh.get(id) ?? 0) + n);
  for (const i of items) {
    if (tipeMap.get(i.produkId) === "paket") {
      for (const k of isi.filter((x) => x.paket_id === i.produkId)) tambah(k.produk_id, k.jumlah * i.jumlah);
    } else {
      tambah(i.produkId, i.jumlah);
    }
  }
  if (butuh.size === 0) return null;

  const { data: stokRows, error: errStok } = await supabase
    .from("produk")
    .select("id, name, stock")
    .in("id", [...butuh.keys()]);
  if (errStok) throw errStok;

  for (const r of stokRows ?? []) {
    const perlu = butuh.get((r as any).id) ?? 0;
    if ((r as any).stock <= 0) return `${(r as any).name} sudah habis`;
    if ((r as any).stock < perlu) return `Stok ${(r as any).name} tersisa ${(r as any).stock}`;
  }
  return null;
}