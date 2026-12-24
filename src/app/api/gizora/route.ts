import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { loadDatabaseSnapshot, pgRepository } from "@/lib/pg-repository";
import { DEMO_TODAY } from "@/lib/seed";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Sesi belum masuk." }, { status: 401 });
    }
    const db = await loadDatabaseSnapshot(user.id);
    return NextResponse.json({ db, user });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memuat data PostgreSQL.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Sesi berakhir. Silakan masuk kembali." }, { status: 401 });
    }

    const body = (await req.json()) as { action?: string; payload?: Record<string, unknown> };
    const action = body.action;
    const p = body.payload ?? {};

    switch (action) {
      case "upsertDapur":
        if (user.role !== "admin_pusat") throw new Error("Hanya Admin Pusat yang diizinkan.");
        await pgRepository.upsertDapur(p as Parameters<typeof pgRepository.upsertDapur>[0]);
        break;
      case "upsertSekolah":
        if (user.role !== "admin_pusat") throw new Error("Hanya Admin Pusat yang diizinkan.");
        await pgRepository.upsertSekolah(p as Parameters<typeof pgRepository.upsertSekolah>[0]);
        break;
      case "upsertPemasok":
        if (user.role !== "admin_pusat") throw new Error("Hanya Admin Pusat yang diizinkan.");
        await pgRepository.upsertPemasok(p as Parameters<typeof pgRepository.upsertPemasok>[0]);
        break;
      case "togglePemasokStatus":
        if (user.role !== "admin_pusat") throw new Error("Hanya Admin Pusat yang diizinkan.");
        await pgRepository.togglePemasokStatus(String(p.pemasokId ?? ""));
        break;
      case "upsertBahan":
        if (user.role !== "admin_pusat") throw new Error("Hanya Admin Pusat yang diizinkan.");
        await pgRepository.upsertBahan(p as Parameters<typeof pgRepository.upsertBahan>[0]);
        break;
      case "upsertUser":
        if (user.role !== "admin_pusat") throw new Error("Hanya Admin Pusat yang diizinkan.");
        await pgRepository.upsertUser(p as Parameters<typeof pgRepository.upsertUser>[0]);
        break;
      case "approveOrRejectPengadaan":
        if (user.role !== "admin_pusat") throw new Error("Hanya Admin Pusat yang diizinkan.");
        await pgRepository.approveOrRejectPengadaan({
          ...(p as Omit<Parameters<typeof pgRepository.approveOrRejectPengadaan>[0], "user_id">),
          user_id: user.id,
        });
        break;
      case "escalateKeluhan":
        if (user.role !== "admin_pusat") throw new Error("Hanya Admin Pusat yang diizinkan.");
        await pgRepository.escalateKeluhan(
          p as Parameters<typeof pgRepository.escalateKeluhan>[0]
        );
        break;
      case "resetDemoData":
        if (user.role !== "admin_pusat") throw new Error("Hanya Admin Pusat yang dapat reset data.");
        await pgRepository.resetDemoData();
        break;

      case "createMenu":
        if (user.role !== "admin_sppg") throw new Error("Hanya Admin SPPG yang diizinkan.");
        await pgRepository.createMenu(p as Parameters<typeof pgRepository.createMenu>[0]);
        break;
      case "addResepItem":
        if (user.role !== "admin_sppg") throw new Error("Hanya Admin SPPG yang diizinkan.");
        await pgRepository.addResepItem(p as Parameters<typeof pgRepository.addResepItem>[0]);
        break;
      case "deleteResepItem":
        if (user.role !== "admin_sppg") throw new Error("Hanya Admin SPPG yang diizinkan.");
        await pgRepository.deleteResepItem(String(p.resepId ?? ""));
        break;
      case "createPengadaan":
        if (user.role !== "admin_sppg" || !user.dapur_id) {
          throw new Error("Hanya Admin SPPG yang dapat membuat pengadaan.");
        }
        await pgRepository.createPengadaan({
          ...(p as Omit<Parameters<typeof pgRepository.createPengadaan>[0], "dapur_id" | "created_by">),
          dapur_id: user.dapur_id,
          created_by: user.id,
        });
        break;
      case "cancelPengadaan":
        if (user.role !== "admin_sppg" || !user.dapur_id) {
          throw new Error("Hanya Admin SPPG yang dapat membatalkan pengadaan.");
        }
        await pgRepository.cancelPengadaan(String(p.pengadaanId ?? ""), user.dapur_id);
        break;
      case "recordPenerimaanBahan":
        if (user.role !== "admin_sppg" || !user.dapur_id) {
          throw new Error("Hanya Admin SPPG yang dapat mencatat penerimaan.");
        }
        await pgRepository.recordPenerimaanBahan({
          ...(p as Omit<Parameters<typeof pgRepository.recordPenerimaanBahan>[0], "dapur_id" | "diterima_oleh">),
          dapur_id: user.dapur_id,
          diterima_oleh: user.nama,
        });
        break;
      case "recordQC":
        if (user.role !== "admin_sppg" || !user.dapur_id) {
          throw new Error("Hanya Admin SPPG yang dapat mencatat QC.");
        }
        await pgRepository.recordQC({
          ...(p as Omit<Parameters<typeof pgRepository.recordQC>[0], "dapur_id">),
          dapur_id: user.dapur_id,
        });
        break;
      case "createProduksi":
        if (user.role !== "admin_sppg" || !user.dapur_id) {
          throw new Error("Hanya Admin SPPG yang dapat menjadwalkan produksi.");
        }
        await pgRepository.createProduksi({
          ...(p as Omit<Parameters<typeof pgRepository.createProduksi>[0], "dapur_id" | "created_by">),
          dapur_id: user.dapur_id,
          created_by: user.id,
        });
        break;
      case "startProduksi":
        if (user.role !== "admin_sppg" || !user.dapur_id) {
          throw new Error("Hanya Admin SPPG yang diizinkan.");
        }
        await pgRepository.startProduksi(String(p.produksiId ?? ""), user.dapur_id);
        break;
      case "completeProduksi":
        if (user.role !== "admin_sppg" || !user.dapur_id) {
          throw new Error("Hanya Admin SPPG yang diizinkan.");
        }
        await pgRepository.completeProduksi(String(p.produksiId ?? ""), user.dapur_id);
        break;
      case "createDistribusi":
        if (user.role !== "admin_sppg" || !user.dapur_id) {
          throw new Error("Hanya Admin SPPG yang diizinkan.");
        }
        await pgRepository.createDistribusi({
          ...(p as Omit<Parameters<typeof pgRepository.createDistribusi>[0], "dapur_id">),
          dapur_id: user.dapur_id,
        });
        break;
      case "replyKeluhan":
        if (user.role !== "admin_sppg" || !user.dapur_id) {
          throw new Error("Hanya Admin SPPG yang diizinkan.");
        }
        await pgRepository.replyKeluhan(
          p as Parameters<typeof pgRepository.replyKeluhan>[0],
          user.dapur_id
        );
        break;

      case "confirmDistribusi":
        if (user.role !== "admin_sekolah" || !user.sekolah_id) {
          throw new Error("Hanya Admin Sekolah yang diizinkan.");
        }
        await pgRepository.confirmDistribusi(
          p as Parameters<typeof pgRepository.confirmDistribusi>[0],
          user.sekolah_id
        );
        break;
      case "createKeluhan": {
        if (user.role !== "admin_sekolah" || !user.sekolah_id) {
          throw new Error("Hanya Admin Sekolah yang diizinkan.");
        }
        const snap = await loadDatabaseSnapshot(user.id);
        const sekolah = snap.sekolah.find((s) => s.id === user.sekolah_id);
        if (!sekolah) throw new Error("Data sekolah tidak ditemukan.");
        await pgRepository.createKeluhan({
          ...(p as Omit<Parameters<typeof pgRepository.createKeluhan>[0], "sekolah_id" | "dapur_id" | "tanggal_lapor">),
          sekolah_id: sekolah.id,
          dapur_id: sekolah.dapur_id,
          tanggal_lapor: DEMO_TODAY,
        });
        break;
      }

      default:
        return NextResponse.json({ error: `Aksi tidak dikenal: ${action}` }, { status: 400 });
    }

    const db = await loadDatabaseSnapshot(user.id);
    return NextResponse.json({ db });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memproses permintaan.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
