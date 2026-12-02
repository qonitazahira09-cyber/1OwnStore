import { notFound } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import KelolaPaket from "./KelolaPaket";

export const dynamic = "force-dynamic";

export default async function AdminPaketPage() {
  if (!(await isAdmin())) notFound();
  return <KelolaPaket />;
}