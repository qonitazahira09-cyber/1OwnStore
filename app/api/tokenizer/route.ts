// app/api/tokenizer/route.ts
import { NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { getUserEmail } from "@/lib/session";
import { getCartItems, hitungTotal, parseIds, cekStok, beratTotal } from "@/lib/keranjang";
import { hitungOngkir } from "@/lib/rajaongkir";
import { kurirAktifKode } from "@/lib/kurirAktif"; // BARU

export async function POST(request: Request) {
  let pesananId: number | null = null;

  try {
    const email = await getUserEmail();
    if (!email) return NextResponse.json({ error: "Belum masuk" }, { status: 401 });

    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (!serverKey) {
      console.error("MIDTRANS_SERVER_KEY belum diatur");
      return NextResponse.json({ error: "Konfigurasi pembayaran belum siap" }, { status: 500 });
    }
    const origin = Number(process.env.RAJAONGKIR_ORIGIN_ID);
    if (!Number.isInteger(origin) || origin <= 0)
      return NextResponse.json({ error: "Asal pengiriman belum diatur" }, { status: 500 });

    const body = await request.json();
    const ids = parseIds(Array.isArray(body.items) ? body.items.join(",") : null);
    if (ids.length === 0)
      return NextResponse.json({ error: "Tidak ada item dipilih" }, { status: 400 });

    const nama = String(body.customerDetails?.first_name ?? "").trim().slice(0, 100);
    const telepon = String(body.customerDetails?.phone ?? "").trim().slice(0, 20);
    const detailAlamat = String(body.alamat ?? "").trim().slice(0, 200);
    const tujuanLabel = String(body.tujuanLabel ?? "").trim().slice(0, 150); // hanya teks alamat, bukan harga
    const catatan = String(body.catatan ?? "").trim().slice(0, 300);
    if (!nama || !telepon)
      return NextResponse.json({ error: "Nama dan telepon wajib diisi" }, { status: 400 });

    const tujuanId = Number(body.tujuan);
    const kurirKode = String(body.kurir ?? "").toLowerCase().slice(0, 20);
    const layanan = String(body.layanan ?? "").slice(0, 30);
    if (!Number.isInteger(tujuanId) || tujuanId <= 0 || !kurirKode || !layanan)
      return NextResponse.json({ error: "Pilih tujuan dan kurir dulu" }, { status: 400 });

    // BARU: tolak kurir yang sudah dimatikan admin
    const aktif = await kurirAktifKode();
    if (!aktif.includes(kurirKode))
      return NextResponse.json(
        { error: "Kurir ini sedang tidak tersedia, pilih ulang kurirnya" },
        { status: 409 }
      );

    const alamat = [detailAlamat, tujuanLabel].filter(Boolean).join(", ");

    // Hitung ulang dari database, hanya baris milik email ini
    const items = await getCartItems(email, ids);
    if (items.length === 0)
      return NextResponse.json({ error: "Item tidak ditemukan" }, { status: 404 });

    const errStok = await cekStok(items);
    if (errStok) return NextResponse.json({ error: errStok }, { status: 409 });

    // Ongkir: dihitung ulang dari RajaOngkir, bukan dari angka browser
    const opsi = await hitungOngkir(origin, tujuanId, beratTotal(items), kurirKode);
    const pilih = opsi.find((o) => o.kode === kurirKode && o.layanan === layanan);
    if (!pilih)
      return NextResponse.json(
        { error: "Layanan kurir tidak tersedia, pilih ulang kurirnya" },
        { status: 409 }
      );
    const kurirLabel = `${pilih.nama} ${pilih.layanan}`.slice(0, 60);

    // Kupon (opsional): dicek ulang di server
    const kodeKupon = String(body.kupon ?? "").trim().toUpperCase().slice(0, 30);
    let potongan = 0;
    let kuponKode: string | null = null;
    if (kodeKupon) {
      const { subtotal: bruto } = hitungTotal(items);
      const { data: cek, error: errKupon } = await supabase.rpc("klaim_kupon", {
        p_kode: kodeKupon,
        p_email: email,
        p_subtotal: bruto,
      });
      if (errKupon) {
        console.error("Cek kupon:", errKupon);
        return NextResponse.json({ error: "Gagal memeriksa kupon" }, { status: 500 });
      }
      if (!cek?.ok)
        return NextResponse.json({ error: cek?.pesan ?? "Kupon tidak valid" }, { status: 409 });
      potongan = cek.potongan;
      kuponKode = cek.kode;
    }

    const { subtotal, ongkir, biayaGaransi, total } = hitungTotal(items, potongan, pilih.biaya);

    // Pakai ulang pesanan menunggu yang identik (masih dalam 24 jam)
    const batas = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: lama } = await supabase
      .from("pesanan")
      .select("id, order_id, snap_token, total, nama_penerima, telepon, alamat, catatan, kupon_kode, kurir")
      .eq("email_user", email)
      .eq("status", "menunggu")
      .gt("created_at", batas)
      .not("snap_token", "is", null)
      .order("created_at", { ascending: false });

    for (const o of lama ?? []) {
      if (
        o.total !== total ||
        o.nama_penerima !== nama ||
        o.telepon !== telepon ||
        o.alamat !== alamat ||
        o.catatan !== catatan ||
        o.kurir !== kurirLabel ||
        (o.kupon_kode ?? null) !== kuponKode
      ) continue;

      const { data: its } = await supabase
        .from("pesanan_item")
        .select("keranjang_id")
        .eq("pesanan_id", o.id);
      const set = new Set((its ?? []).map((r: any) => r.keranjang_id));
      if (set.size === items.length && items.every((i) => set.has(i.id))) {
        return NextResponse.json({ token: o.snap_token, orderId: o.order_id });
      }
    }

    const orderId = `OWNSTORE-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    // 1. Simpan pesanan (status menunggu)
    const { data: pesanan, error: errPesanan } = await supabase
      .from("pesanan")
      .insert({
        order_id: orderId,
        email_user: email,
        status: "menunggu",
        subtotal,
        potongan,
        kupon_kode: kuponKode,
        ongkir,
        biaya_garansi: biayaGaransi,
        total,
        nama_penerima: nama,
        telepon,
        alamat,
        catatan,
        kurir: kurirLabel,
        tujuan_id: tujuanId,
      })
      .select("id")
      .single();
    if (errPesanan || !pesanan) {
      console.error("Simpan pesanan:", errPesanan);
      return NextResponse.json({ error: "Gagal menyimpan pesanan" }, { status: 500 });
    }
    pesananId = pesanan.id;

    // 1b. Klaim kupon (atomik). Gagal = pesanan dibuang.
    if (kuponKode) {
      const { data: klaim, error: errKlaim } = await supabase.rpc("klaim_kupon", {
        p_kode: kuponKode,
        p_email: email,
        p_subtotal: subtotal,
        p_pesanan_id: pesanan.id,
      });
      if (errKlaim || !klaim?.ok) {
        console.error("Klaim kupon:", errKlaim ?? klaim);
        await supabase.from("pesanan").delete().eq("id", pesanan.id);
        pesananId = null;
        return NextResponse.json(
          { error: klaim?.pesan ?? "Kupon tidak bisa dipakai" },
          { status: 409 }
        );
      }
    }

    // 2. Simpan item (snapshot nama & harga saat ini)
    const { error: errItem } = await supabase.from("pesanan_item").insert(
      items.map((i) => ({
        pesanan_id: pesanan.id,
        produk_id: i.produkId,
        keranjang_id: i.id,
        nama: i.nama,
        varian: i.varian,
        ukuran: i.ukuran,
        harga: i.harga,
        jumlah: i.jumlah,
        subtotal: i.subtotal,
      }))
    );
    if (errItem) {
      console.error("Simpan item pesanan:", errItem);
      await supabase.from("pesanan").delete().eq("id", pesanan.id);
      return NextResponse.json({ error: "Gagal menyimpan pesanan" }, { status: 500 });
    }

    // 3. Minta token ke Midtrans
    const authString = Buffer.from(`${serverKey.trim()}:`).toString("base64");
    const response = await fetch("https://app.sandbox.midtrans.com/snap/v1/transactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Basic ${authString}`,
      },
      body: JSON.stringify({
        transaction_details: { order_id: orderId, gross_amount: total },
        customer_details: { first_name: nama, phone: telepon, email },
        expiry: { unit: "hours", duration: 24 },
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      console.error("Midtrans Error Response:", data);
      await supabase.from("pesanan").delete().eq("id", pesanan.id);
      return NextResponse.json(
        { error: data.error_messages ? data.error_messages.join(", ") : "Gagal ke Midtrans" },
        { status: response.status }
      );
    }

    await supabase.from("pesanan").update({ snap_token: data.token }).eq("id", pesanan.id);
    return NextResponse.json({ token: data.token, orderId });
  } catch (error: any) {
    console.error("Server Error:", error);
    if (pesananId) await supabase.from("pesanan").delete().eq("id", pesananId);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}