
 // ==========================================
 // KOST PLANNER 2.2
 // BACKEND DATA API
 // ==========================================

import { supabase, ownerId } from "../lib/supabase.js";


// ==========================================
// 1. MAIN API HANDLER
// ==========================================

export default async function handler(req, res) {

    res.setHeader("Cache-Control", "no-store");

    // Batasi API untuk pengembangan lokal
    if (process.env.VERCEL_ENV !== "development") {

        return res.status(403).json({
            success: false,
            message: "API belum tersedia secara publik."
        });

    }

    try {

        const { resource } = req.query;

        switch (resource) {

            case "needs":
                return await handleNeeds(req, res);

            case "categories":
                return await handleCategories(req, res);

            case "members":
                return await handleMembers(req, res);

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
// 2. NEEDS - HTTP METHOD
// ==========================================

async function handleNeeds(req, res) {

    switch (req.method) {

        case "GET":
            return await getNeeds(res);

        case "POST":
            return await createNeed(req, res);

        case "PATCH":
            return await updateNeed(req, res);

        case "DELETE":
            return await deleteNeed(req, res);

        default:

            res.setHeader("Allow", "GET, POST, PATCH, DELETE");

            return res.status(405).json({
                success: false,
                message: "Method tidak diizinkan."
            });

    }

}


// ==========================================
// 3. VALIDASI DATA KEBUTUHAN
// ==========================================

function validateNeed(body) {

    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return null;
    }

    const name = String(body.name ?? "").trim();
    const quantity = Number(body.quantity ?? 1);
    const price = Number(body.price ?? 0);
    const priority = body.priority ?? "penting";
    const status = body.status ?? "belum_dibeli";

    const priorities = [
        "wajib",
        "penting",
        "opsional"
    ];

    const statuses = [
        "belum_dibeli",
        "sudah_dibeli",
        "sudah_tersedia"
    ];

    if (
        !name ||
        name.length > 200 ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 100000 ||
        !Number.isFinite(price) ||
        price < 0 ||
        price > 999999999999.99 ||
        !priorities.includes(priority) ||
        !statuses.includes(status)
    ) {

        return null;

    }

    return {
        name,
        quantity,
        price,
        priority,
        status,
        notes: String(body.notes ?? "").slice(0, 2000)
    };

}


// ==========================================
// 4. VALIDASI UUID
// ==========================================

function validId(id) {

    return typeof id === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

}


// ==========================================
// 5. NEEDS - READ
// Mengambil seluruh data kebutuhan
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
        data
    });

}


// ==========================================
// 6. NEEDS - CREATE
// Menambahkan barang baru
// ==========================================

async function createNeed(req, res) {

    const payload = validateNeed(req.body);

    if (!payload) {

        return res.status(400).json({
            success: false,
            message: "Data barang tidak valid."
        });

    }

    const { data, error } = await supabase
        .from("needs")
        .insert({
            ...payload,
            user_id: ownerId
        })
        .select()
        .single();

    if (error) {
        throw error;
    }

    return res.status(201).json({
        success: true,
        message: "Barang berhasil ditambahkan.",
        data
    });

}


// ==========================================
// 7. NEEDS - UPDATE
// Memperbarui data barang
// ==========================================

async function updateNeed(req, res) {

    const { id } = req.query;
    const payload = validateNeed(req.body);

    if (!validId(id) || !payload) {

        return res.status(400).json({
            success: false,
            message: "ID atau data barang tidak valid."
        });

    }

    const { data, error } = await supabase
        .from("needs")
        .update(payload)
        .eq("id", id)
        .eq("user_id", ownerId)
        .select()
        .maybeSingle();

    if (error) {
        throw error;
    }

    if (!data) {

        return res.status(404).json({
            success: false,
            message: "Barang tidak ditemukan."
        });

    }

    return res.status(200).json({
        success: true,
        message: "Barang berhasil diperbarui.",
        data
    });

}


// ==========================================
// 8. NEEDS - DELETE
// Menghapus data barang
// ==========================================

async function deleteNeed(req, res) {

    const { id } = req.query;

    if (!validId(id)) {

        return res.status(400).json({
            success: false,
            message: "ID barang tidak valid."
        });

    }

    const { data, error } = await supabase
        .from("needs")
        .delete()
        .eq("id", id)
        .eq("user_id", ownerId)
        .select("id")
        .maybeSingle();

    if (error) {
        throw error;
    }

    if (!data) {

        return res.status(404).json({
            success: false,
            message: "Barang tidak ditemukan."
        });

    }

    return res.status(200).json({
        success: true,
        message: "Barang berhasil dihapus."
    });

}


// ==========================================
// 9. CATEGORIES - HTTP METHOD
// ==========================================

async function handleCategories(req, res) {

    switch (req.method) {

        case "GET":
            return await getCategories(res);

        default:

            res.setHeader("Allow", "GET");

            return res.status(405).json({
                success: false,
                message: "Method tidak diizinkan."
            });

    }

}


// ==========================================
// 10. CATEGORIES - READ
// Mengambil daftar kategori barang
// ==========================================

async function getCategories(res) {

    const { data, error } = await supabase
        .from("categories")
        .select("id, name")
        .eq("user_id", ownerId)
        .order("name", {
            ascending: true
        });

    if (error) {
        throw error;
    }

    return res.status(200).json({
        success: true,
        data
    });

}


// ==========================================
// 11. MEMBERS - HTTP METHOD
// ==========================================

async function handleMembers(req, res) {

    switch (req.method) {

        case "GET":
            return await getMembers(res);

        default:

            res.setHeader("Allow", "GET");

            return res.status(405).json({
                success: false,
                message: "Method tidak diizinkan."
            });

    }

}


// ==========================================
// 12. MEMBERS - READ
// Mengambil daftar penghuni kost
// ==========================================

async function getMembers(res) {

    const { data, error } = await supabase
        .from("members")
        .select("id, name, avatar_color")
        .eq("user_id", ownerId)
        .order("created_at", {
            ascending: true
        });

    if (error) {
        throw error;
    }

    return res.status(200).json({
        success: true,
        data
    });

}


// ==========================================
// END OF KOST PLANNER BACKEND API
// ==========================================
