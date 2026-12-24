import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { ensureDbReady } from "@/lib/db-init";
import { createSessionToken, SESSION_COOKIE_NAME, verifyPassword } from "@/lib/auth";
import type { User } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string; password?: string };
    const email = (body.email ?? "").trim().toLowerCase();
    const password = body.password ?? "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email dan kata sandi wajib diisi." },
        { status: 400 }
      );
    }

    await ensureDbReady();

    const res = await getPool().query<User & { password_hash: string }>(
      `SELECT id, nama, email, password_hash, role, dapur_id, sekolah_id, status
       FROM users
       WHERE LOWER(email) = $1
       LIMIT 1`,
      [email]
    );

    const row = res.rows[0];
    if (!row || !verifyPassword(password, row.password_hash)) {
      return NextResponse.json(
        { error: "Email atau kata sandi tidak sesuai." },
        { status: 401 }
      );
    }

    if (row.status !== "Aktif") {
      return NextResponse.json(
        { error: "Akun ini berstatus Nonaktif. Hubungi Admin Pusat." },
        { status: 403 }
      );
    }

    const token = createSessionToken(row.id);
    const user: User = {
      id: row.id,
      nama: row.nama,
      email: row.email,
      role: row.role,
      dapur_id: row.dapur_id,
      sekolah_id: row.sekolah_id,
      status: row.status,
    };

    const response = NextResponse.json({ user });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal terhubung ke database.";
    return NextResponse.json(
      { error: `Koneksi database gagal: ${message}` },
      { status: 503 }
    );
  }
}
