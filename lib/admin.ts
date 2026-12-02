import { auth } from "@/lib/auth-google";
import { getCurrentUserProfile } from "@/lib/auth";

function getAdminList() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email?: string | null) {
  return !!email && getAdminList().includes(email.toLowerCase());
}

export async function isAdmin() {
  const session = await auth();
  const email = session?.user?.email ?? (await getCurrentUserProfile())?.email;
  return isAdminEmail(email);
}