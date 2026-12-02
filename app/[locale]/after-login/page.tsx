import { redirect } from "next/navigation";
import { auth } from "@/lib/auth-google";
import { isAdminEmail } from "@/lib/admin";

export default async function AfterLogin() {
  const session = await auth();

  if (!session?.user?.email) redirect("/id/masuk");

  redirect(
    isAdminEmail(session.user.email) ? "/id/admin" : "/id/profile/biodataProfile"
  );
}