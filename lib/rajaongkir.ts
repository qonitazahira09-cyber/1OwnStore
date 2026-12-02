// lib/rajaongkir.ts
const BASE = "https://rajaongkir.komerce.id/api/v1";

function apiKey() {
  const k = process.env.RAJAONGKIR_API_KEY;
  if (!k) throw new Error("RAJAONGKIR_API_KEY belum diatur");
  return k.trim();
}

export type Tujuan = { id: number; label: string };
export type OpsiOngkir = {
  kode: string; // jne, sicepat, ...
  nama: string;
  layanan: string; // REG, YES, ...
  deskripsi: string;
  biaya: number;
  etd: string;
};

export async function cariTujuan(q: string, limit = 10): Promise<Tujuan[]> {
  const url = `${BASE}/destination/domestic-destination?search=${encodeURIComponent(q)}&limit=${limit}&offset=0`;
  const res = await fetch(url, { headers: { key: apiKey() }, cache: "no-store" });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error("RajaOngkir cari:", res.status, json);
    throw new Error("Gagal mencari tujuan");
  }
  return (json.data ?? []).map((d: any) => ({ id: Number(d.id), label: String(d.label) }));
}

/** couriers: "jne" atau "jne:sicepat:jnt" (dipisah titik dua) */
export async function hitungOngkir(
  origin: number,
  destination: number,
  weightGram: number,
  couriers: string
): Promise<OpsiOngkir[]> {
  const res = await fetch(`${BASE}/calculate/domestic-cost`, {
    method: "POST",
    headers: { key: apiKey(), "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      origin: String(origin),
      destination: String(destination),
      weight: String(Math.max(1, Math.round(weightGram))),
      courier: couriers,
      price: "lowest",
    }),
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error("RajaOngkir tarif:", res.status, json);
    throw new Error("Gagal menghitung ongkir");
  }
  return (json.data ?? [])
    .map((d: any) => ({
      kode: String(d.code ?? "").toLowerCase(),
      nama: String(d.name ?? d.code ?? ""),
      layanan: String(d.service ?? ""),
      deskripsi: String(d.description ?? ""),
      biaya: Number(d.cost ?? 0),
      etd: String(d.etd ?? ""),
    }))
    .filter((o: OpsiOngkir) => o.kode && o.layanan && o.biaya > 0);
}

