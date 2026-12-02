import React from "react";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import AdminShell from "./AdminShell";

export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!(await isAdmin())) {
    redirect(`/${locale}/masuk`);
  }

  return <AdminShell>{children}</AdminShell>;
}