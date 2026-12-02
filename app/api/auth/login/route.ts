import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { supabase } from "@/lib/db";
import { isAdminEmail } from "@/lib/admin";


export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { message: "Email dan kata sandi wajib diisi" },
        { status: 400 }
      );
    }

    const { data: user, error } = await supabase
      .from("users")
      .select("id, nama, email, password")
      .eq("email", email)
      .maybeSingle();

    if (error) {
      console.error("Supabase Error:", error);
      return NextResponse.json(
        { message: "Terjadi kesalahan server" },
        { status: 500 }
      );
    }

    if (!user) {
      return NextResponse.json(
        { message: "Email atau kata sandi salah" },
        { status: 401 }
      );
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return NextResponse.json(
        { message: "Email atau kata sandi salah" },
        { status: 401 }
      );
    }

    // Role ditentukan di server
const role = isAdminEmail(user.email) ? "admin" : "user";

    const token = jwt.sign(
      { id: user.id, nama: user.nama, email: user.email, role },
      process.env.JWT_SECRET as string,
      { expiresIn: "7d" }
    );

    const response = NextResponse.json(
      {
        message: "Berhasil masuk",
        nama: user.nama,
        role,
        redirectTo: role === "admin" ? "/id/admin" : "/id/profile/biodataProfile",
      },
      { status: 200 }
    );

    response.cookies.set("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });

    return response;
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { message: "Terjadi kesalahan server" },
      { status: 500 }
    );
  }
}