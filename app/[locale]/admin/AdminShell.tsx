"use client";

import React from "react";
import { usePathname, useRouter } from "next/navigation";
import AppShell, { MenuKey } from "@/components/sideNav";

const ROUTES: Record<MenuKey, string> = {
  dashboard: "/admin",
  produk: "/admin/kelola",
  paket: "/admin/paket",
  pesanan: "/admin/pesanan",
  laporan: "/admin/laporan",
  profil: "/admin/profile",
  pengaturan: "/admin/pengaturan",
};

function getActiveMenu(pathname: string): MenuKey {
  if (pathname.includes("/admin/kelola")) return "produk";
  if (pathname.includes("/admin/paket")) return "paket";
  if (pathname.includes("/admin/pesanan")) return "pesanan";
  if (pathname.includes("/admin/laporan")) return "laporan";
  if (pathname.includes("/admin/profile")) return "profil";
  if (pathname.includes("/admin/pengaturan")) return "pengaturan";
  return "dashboard";
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const basePath = `/${pathname.split("/")[1]}`; // "/id"

  return (
    <AppShell
      activeMenu={getActiveMenu(pathname)}
      basePath={basePath}
      onMenuChange={(key) => router.push(`${basePath}${ROUTES[key]}`)}
    >
      {children}
    </AppShell>
  );
}