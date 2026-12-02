// lib/paket.ts
import { supabase } from "@/lib/supabase";
import { rowToProduct, type Product } from "@/lib/produk";

export const PENERIMA = ["Orang Tua", "Teman & Rekan", "Si Kecil", "Keluarga"] as const;

export type PaketIsi = {
  produkId: string;
  nama: string;
  thumbnail: string;
  jumlah: number;
  harga: number;
};
export type Paket = Product & { isi: PaketIsi[] };

/** Ambil paket beserta isinya. Tanpa id = semua paket. */
export async function listPaket(id?: string): Promise<Paket[]> {
  let q = supabase.from("produk").select("*").eq("tipe", "paket").order("created_at", { ascending: false });
  if (id) q = q.eq("id", id);
  const { data: rows, error } = await q;
  if (error) throw error;
  if (!rows || rows.length === 0) return [];

  const paketIds = rows.map((r: any) => r.id);
  const { data: isiRows, error: e2 } = await supabase
    .from("paket_isi")
    .select("paket_id, produk_id, jumlah")
    .in("paket_id", paketIds)
    .order("id", { ascending: true });
  if (e2) throw e2;

  const produkIds = [...new Set((isiRows ?? []).map((r: any) => r.produk_id as number))];
  const { data: prods, error: e3 } = produkIds.length
    ? await supabase.from("produk").select("id, name, price, thumbnail, images").in("id", produkIds)
    : { data: [], error: null };
  if (e3) throw e3;
  const pMap = new Map((prods ?? []).map((p: any) => [p.id as number, p]));

  return rows.map((r: any) => ({
    ...rowToProduct(r),
    isi: (isiRows ?? [])
      .filter((x: any) => x.paket_id === r.id)
      .map((x: any) => {
        const p: any = pMap.get(x.produk_id) ?? {};
        return {
          produkId: String(x.produk_id),
          nama: p.name ?? "(produk dihapus)",
          thumbnail: p.thumbnail || p.images?.[0] || "",
          jumlah: x.jumlah,
          harga: p.price ?? 0,
        };
      }),
  }));
}

type Hasil =
  | { ok: true; row: Record<string, unknown>; isi: { produkId: number; jumlah: number }[] }
  | { ok: false; pesan: string };

const gagal = (pesan: string): Hasil => ({ ok: false, pesan });

/** Validasi body dari admin. Semua dicek di server, bukan hanya di form. */
export async function validasiPaket(b: any): Promise<Hasil> {
  const name = String(b.name ?? "").trim().slice(0, 120);
  const sku = String(b.sku ?? "").trim().slice(0, 40);
  const price = Number(b.price);
  if (!name || !sku) return gagal("Nama dan SKU wajib diisi");
  if (!Number.isInteger(price) || price <= 0) return gagal("Harga harus lebih dari 0");

  const penerima = b.penerima ? String(b.penerima) : null;
  if (penerima && !(PENERIMA as readonly string[]).includes(penerima))
    return gagal("Penerima tidak valid");

  const gabung = new Map<number, number>();
  for (const r of Array.isArray(b.isi) ? b.isi : []) {
    const id = Number(r?.produkId);
    const jml = Number(r?.jumlah);
    if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(jml) || jml < 1)
      return gagal("Isi paket tidak valid");
    gabung.set(id, (gabung.get(id) ?? 0) + jml);
  }
  if (gabung.size === 0) return gagal("Pilih minimal satu produk untuk isi paket");
  if (gabung.size > 20) return gagal("Maksimal 20 produk per paket");
  if ([...gabung.values()].some((n) => n > 99)) return gagal("Jumlah per produk maksimal 99");

  const { data: prods, error } = await supabase
    .from("produk")
    .select("id, tipe, thumbnail, images")
    .in("id", [...gabung.keys()]);
  if (error) return gagal("Gagal memeriksa isi paket");
  if ((prods ?? []).length !== gabung.size) return gagal("Ada produk isi yang tidak ditemukan");
  if ((prods ?? []).some((p: any) => p.tipe !== "satuan"))
    return gagal("Isi paket hanya boleh produk satuan");

  // Galeri: foto kombinasi dulu, lalu foto utama tiap produk isi
  const kombinasi = String(b.foto ?? "").trim().slice(0, 500);
  const pMap = new Map((prods ?? []).map((p: any) => [p.id as number, p]));
  const foto: string[] = [];
  if (kombinasi) foto.push(kombinasi);
  for (const id of gabung.keys()) {
    const p: any = pMap.get(id);
    const f = p?.thumbnail || p?.images?.[0];
    if (f && !foto.includes(f)) foto.push(f);
  }

  const priceOld = b.priceOld ? Number(b.priceOld) : null;

  return {
    ok: true,
    isi: [...gabung.entries()].map(([produkId, jumlah]) => ({ produkId, jumlah })),
    row: {
      name,
      sku,
      category: "Paket",
      price,
      price_old: priceOld && priceOld > price ? priceOld : null,
      discount: b.discount ? String(b.discount).slice(0, 20) : null,
      unit: "paket",
      thumbnail: foto[0] ?? null,
      images: foto,
      description: b.description ? String(b.description).slice(0, 2000) : null,
      tipe: "paket",
      penerima,
      variants: [],
      sizes: [],
      accordions: [],
      
    },
  };
}