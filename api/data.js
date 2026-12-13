// ==========================================
// KOST PLANNER 2.1
// BACKEND DATA API
// ==========================================

import { supabase, ownerId } from "../lib/supabase.js";

// ==========================================
// 1. MAIN API HANDLER
// ==========================================

export default async function handler(req, res) {

    res.setHeader("Cache-Control", "no-store");

    // Hanya untuk pengujian lokal
    if (process.env.VERCEL_ENV === "production" ||
        process.env.VERCEL_ENV === "preview") {
        return res.status(403).json({
            success: false,
            message: "API belum tersedia secara publik."
        });
    }

    try {

        const { resource } = req.query;

        // Daftar resource yang tersedia
        switch (resource) {

            case "needs":
                return await handleNeeds(req, res);

            default:
                return res.status(400).json({
                    success: false,
                    message: "Resource tidak tersedia."
                });

        }

    } catch (error) {

        console.error("API Error:", error.code || error.name);

        return res.status(500).json({
            success: false,
            message: "Terjadi kesalahan pada server."
        });

    }
}

// ==========================================
// 2. NEEDS - MANAJEMEN KEBUTUHAN
// ==========================================

async function handleNeeds(req, res) {

    switch (req.method) {

        case "GET":
            return await getNeeds(res);

        default:
            res.setHeader("Allow", "GET");

            return res.status(405).json({
                success: false,
                message: "Method tidak diizinkan."
            });

    }
}

// ==========================================
// 3. READ - MENGAMBIL DATA KEBUTUHAN
// ==========================================

async function getNeeds(res) {

    const { data, error } = await supabase
        .from("needs")
        .select("*")
        .eq("user_id", ownerId)
        .order("created_at", {
            ascending: false
        });

    if (error) {
        throw error;
    }

    return res.status(200).json({
        success: true,
        data: data
    });

}
