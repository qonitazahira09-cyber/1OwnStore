import { NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { isAdmin } from "@/lib/admin";

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ message: "Tidak diizinkan" }, { status: 403 });
  }

  const now = new Date();
  const awalBulan = new Date(now.getFullYear(), now.getMonth(), 1);
  const awalBulanLalu = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const [lunasRes, terbaruRes, tokoRes] = await Promise.all([
    supabase
      .from("pesanan")
      .select("id, total, status_kirim, created_at, paid_at")
      .eq("status", "dibayar")
      .limit(1000),
    supabase
      .from("pesanan")
      .select("id, order_id, status, status_kirim, total, metode_bayar, nama_penerima, created_at")
      .in("status", ["menunggu", "dibayar"])
      .order("created_at", { ascending: false })
      .limit(5),
    supabase.from("pengaturan_toko").select("nama_toko").eq("id", 1).maybeSingle(),
  ]);

  if (lunasRes.error || terbaruRes.error) {
    console.error("GET admin/dashboard:", lunasRes.error ?? terbaruRes.error);
    return NextResponse.json({ message: "Gagal memuat dashboard" }, { status: 500 });
  }

  const lunas = lunasRes.data ?? [];
  const tanggal = (p: { paid_at: string | null; created_at: string }) =>
    new Date(p.paid_at ?? p.created_at);

  const bulanIni = lunas.filter((p) => tanggal(p) >= awalBulan);
  const bulanLalu = lunas.filter((p) => tanggal(p) >= awalBulanLalu && tanggal(p) < awalBulan);
  const omzet = bulanIni.reduce((a, p) => a + p.total, 0);
  const omzetLalu = bulanLalu.reduce((a, p) => a + p.total, 0);

  // item: pesanan terbaru + pesanan lunas bulan ini (untuk produk terlaris)
  const terbaru = terbaruRes.data ?? [];
  const ids = Array.from(new Set([...terbaru.map((p) => p.id), ...bulanIni.map((p) => p.id)]));
  const items: { pesanan_id: number; produk_id: number | null; nama: string; jumlah: number }[] = [];

  if (ids.length > 0) {
    const { data, error } = await supabase
      .from("pesanan_item")
      .select("pesanan_id, produk_id, nama, jumlah")
      .in("pesanan_id", ids);
    if (error) {
      console.error("GET admin/dashboard item:", error);
      return NextResponse.json({ message: "Gagal memuat item" }, { status: 500 });
    }
    items.push(...(data ?? []));
  }

  // produk terlaris bulan ini
  const idBulanIni = new Set(bulanIni.map((p) => p.id));
  const qty = new Map<number, { nama: string; qty: number }>();
  items.forEach((i) => {
    if (i.produk_id == null || !idBulanIni.has(i.pesanan_id)) return;
    const cur = qty.get(i.produk_id) ?? { nama: i.nama, qty: 0 };
    cur.qty += i.jumlah;
    qty.set(i.produk_id, cur);
  });
  const top = Array.from(qty, ([id, v]) => ({ id, ...v })).sort((a, b) => b.qty - a.qty)[0];

  let terlaris = null;
  if (top) {
    const { data: produk } = await supabase
      .from("produk")
      .select("name, price, stock, unit, thumbnail")
      .eq("id", top.id)
      .maybeSingle();
    terlaris = {
      nama: produk?.name ?? top.nama,
      terjual: top.qty,
      harga: produk?.price ?? 0,
      stok: produk?.stock ?? 0,
      unit: produk?.unit ?? "pcs",
      thumbnail: produk?.thumbnail ?? null,
    };
  }

  return NextResponse.json({
    toko: tokoRes.data?.nama_toko || "1OwnStore",
    omzet,
    pertumbuhan: omzetLalu > 0 ? ((omzet - omzetLalu) / omzetLalu) * 100 : null,
    jumlahLunas: bulanIni.length,
    perluKemas: lunas.filter((p) => p.status_kirim !== "dikirim" && p.status_kirim !== "diterima").length,
    dikirim: lunas.filter((p) => p.status_kirim === "dikirim").length,
    terbaru: terbaru.map(({ id, ...p }) => ({
      ...p,
      items: items.filter((i) => i.pesanan_id === id).map((i) => ({ nama: i.nama, jumlah: i.jumlah })),
    })),
    terlaris,
  });
}