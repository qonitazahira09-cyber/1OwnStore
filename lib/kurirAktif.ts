// lib/kurirAktif.ts
import { supabase } from "@/lib/db";
import { KURIR } from "@/lib/kurir";

/** Kode RajaOngkir untuk kurir yang sedang diaktifkan admin, mis. ["jne","jnt"] */
export async function kurirAktifKode(): Promise<string[]> {
  const { data, error } = await supabase
    .from("pengaturan_toko")
    .select("kurir_aktif")
    .eq("id", 1)
    .single();

  if (error) {
    console.error("Baca kurir_aktif:", error);
    return [];
  }
  const aktif: string[] = Array.isArray(data?.kurir_aktif) ? data.kurir_aktif : [];
  return KURIR.filter((k) => aktif.includes(k.code)).map((k) => k.ro);
}