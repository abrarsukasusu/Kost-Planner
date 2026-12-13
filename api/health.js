// ==========================================
// KOST PLANNER - CONNECTION TEST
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

        // 2. Menguji koneksi database
        const { data, error } = await supabase
            .from("profiles")
            .select("id")
            .eq("id", ownerId)
            .maybeSingle();

        if (error || !data) {
            throw new Error("Database belum siap.");
        }

        // 3. Koneksi berhasil
        return res.status(200).json({
            success: true,
            message: "Kost Planner terhubung ke Supabase."
        });

    } catch (error) {

        // 4. Koneksi gagal
        return res.status(500).json({
            success: false,
            message: "Koneksi Supabase gagal."
        });

    }
}
