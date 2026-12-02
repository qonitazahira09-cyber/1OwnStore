import NextAuth, { DefaultSession } from "next-auth";
import Google from "next-auth/providers/google";
import { supabase } from "@/lib/db";

declare module "next-auth" {
  interface Session {
    user: {
      id?: string;
      nama?: string;
      nomor_telpon?: string;
    } & DefaultSession["user"];
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
  ],
  pages: {
    signIn: "/id/masuk",
    error: "/id/masuk", // error tampil di /id/masuk?error=XXXX
  },
  callbacks: {
    async signIn({ user }) {
      if (!user.email) {
        console.error("[signIn] Google tidak mengirim email");
        return false;
      }

      const email = user.email.toLowerCase();

      try {
        const { data: existingUser, error: selectError } = await supabase
          .from("users")
          .select("id, email")
          .eq("email", email)
          .maybeSingle();

        if (selectError) {
          console.error("[signIn] Gagal cek user di Supabase:", selectError);
          return false;
        }

        if (!existingUser) {
          const { error: insertError } = await supabase.from("users").insert([
            {
              nama: user.name || "User Google",
              email,
              password: "",
            },
          ]);

          if (insertError) {
            console.error("[signIn] Gagal simpan user Google baru:", insertError);
            return false;
          }
        }

        return true;
      } catch (error) {
        console.error("[signIn] Kesalahan tak terduga:", error);
        return false;
      }
    },

    async session({ session }) {
      if (session.user?.email) {
        const { data: dbUser } = await supabase
          .from("users")
          .select("id, nama, nomor_telpon")
          .eq("email", session.user.email.toLowerCase())
          .maybeSingle();

        if (dbUser) {
          session.user.id = dbUser.id;
          session.user.nama = dbUser.nama;
          session.user.nomor_telpon = dbUser.nomor_telpon;
        }
      }
      return session;
    },
  },
});