// ==========================================
// KOST PLANNER - SUPABASE CONNECTION TEST
// ==========================================

import { supabase, ownerId } from "../lib/supabase.js";

export default async function handler(req, res) {

    // 1. Validasi HTTP method
    if (req.method !== "GET") {
        return res.status(405).json({
            success: false,
            message: "Method tidak diizinkan."
        });
    }

    try {

        // 2. Pengujian database
        const { data, error } = await supabase
            .from("profiles")
            .select("id")
            .eq("id", ownerId)
            .maybeSingle();

        // 3. Pemeriksaan error database
        if (error) {
            console.error("Supabase error:", error.code, error.message);

            return res.status(500).json({
                success: false,
                message: "Terjadi error database."
            });
        }

        // 4. Pemeriksaan identitas internal
        if (!data) {
            console.error("Profil KOST_OWNER_ID tidak ditemukan.");

            return res.status(404).json({
                success: false,
                message: "Profil pemilik tidak ditemukan."
            });
        }

        // 5. Koneksi berhasil
        return res.status(200).json({
            success: true,
            message: "Kost Planner terhubung ke Supabase."
        });

    } catch (error) {

        console.error("Connection error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Koneksi Supabase gagal."
        });

    }
}
