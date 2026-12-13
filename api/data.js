
 // ==========================================
 // KOST PLANNER 2.3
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

        if (error.code === "23503") {
            return res.status(400).json({
                success: false,
                message: "Kategori atau penghuni tidak valid."
            });
        }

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
// 3. VALIDASI UUID
// ==========================================

function validId(id) {

    return typeof id === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

}


// ==========================================
// 4. NORMALISASI UUID OPSIONAL
// ==========================================

function optionalId(value) {

    if (value === undefined || value === null || value === "") {
        return null;
    }

    return value;

}


// ==========================================
// 5. VALIDASI DATA KEBUTUHAN
// ==========================================

function validateNeed(body, partial = false) {

    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return null;
    }

    const payload = {};

    const has = (key) =>
        Object.prototype.hasOwnProperty.call(body, key);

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

    const ownerships = [
        "bersama",
        "pribadi"
    ];

    const paymentMethods = [
        "patungan",
        "sendiri"
    ];

    // Nama barang
    if (!partial || has("name")) {

        const name = String(body.name ?? "").trim();

        if (!name || name.length > 200) {
            return null;
        }

        payload.name = name;

    }

    // Jumlah barang
    if (!partial || has("quantity")) {

        const quantity = Number(body.quantity ?? 1);

        if (
            !Number.isInteger(quantity) ||
            quantity < 1 ||
            quantity > 100000
        ) {
            return null;
        }

        payload.quantity = quantity;

    }

    // Harga barang
    if (!partial || has("price")) {

        const price = Number(body.price ?? 0);

        if (
            !Number.isFinite(price) ||
            price < 0 ||
            price > 999999999999.99
        ) {
            return null;
        }

        payload.price = price;

    }

    // Prioritas
    if (!partial || has("priority")) {

        const priority = body.priority ?? "penting";

        if (!priorities.includes(priority)) {
            return null;
        }

        payload.priority = priority;

    }

    // Status barang
    if (!partial || has("status")) {

        const status = body.status ?? "belum_dibeli";

        if (!statuses.includes(status)) {
            return null;
        }

        payload.status = status;

    }

    // Catatan
    if (!partial || has("notes")) {

        payload.notes = String(body.notes ?? "").slice(0, 2000);

    }

    // Kategori barang
    if (!partial || has("category_id")) {

        const categoryId = optionalId(body.category_id);

        if (categoryId !== null && !validId(categoryId)) {
            return null;
        }

        payload.category_id = categoryId;

    }

    // Kepemilikan barang
    if (!partial || has("ownership")) {

        const ownership = body.ownership ?? "bersama";

        if (!ownerships.includes(ownership)) {
            return null;
        }

        payload.ownership = ownership;

    }

    // Penanggung jawab barang
    if (!partial || has("assigned_to")) {

        const assignedTo = optionalId(body.assigned_to);

        if (assignedTo !== null && !validId(assignedTo)) {
            return null;
        }

        payload.assigned_to = assignedTo;

    }

    // Penghuni yang membayar
    if (!partial || has("paid_by")) {

        const paidBy = optionalId(body.paid_by);

        if (paidBy !== null && !validId(paidBy)) {
            return null;
        }

        payload.paid_by = paidBy;

    }

    // Metode pembayaran
    if (!partial || has("payment_method")) {

        const paymentMethod = body.payment_method ?? "patungan";

        if (!paymentMethods.includes(paymentMethod)) {
            return null;
        }

        payload.payment_method = paymentMethod;

    }

    if (Object.keys(payload).length === 0) {
        return null;
    }

    return payload;

}


// ==========================================
// 6. NEEDS - READ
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
// 7. NEEDS - CREATE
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
// 8. NEEDS - UPDATE
// ==========================================

async function updateNeed(req, res) {

    const { id } = req.query;

    const payload = validateNeed(req.body, true);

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
// 9. NEEDS - DELETE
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
// 10. CATEGORIES - HTTP METHOD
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
// 11. CATEGORIES - READ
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
// 12. MEMBERS - HTTP METHOD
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
// 13. MEMBERS - READ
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
// END OF KOST PLANNER BACKEND API 2.3
// ==========================================
