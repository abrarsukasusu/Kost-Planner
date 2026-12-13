
/* ==========================================
   KOST PLANNER 2.6
   BACKEND DATA API
   ========================================== */

import { supabase, ownerId } from "../lib/supabase.js";

// ==========================================
// 1. KONFIGURASI RESOURCE
// ==========================================

const resources = {
    needs: {
        table: "needs",
        columns: "*",
        order: "created_at",
        ascending: false,
        methods: ["GET", "POST", "PATCH", "DELETE"],
        validate: validateNeed,
        label: "Barang"
    },

    categories: {
        table: "categories",
        columns: "id, name",
        order: "name",
        ascending: true,
        methods: ["GET"]
    },

    members: {
        table: "members",
        columns: "id, name, avatar_color",
        order: "created_at",
        ascending: true,
        methods: ["GET"]
    },

    budgets: {
        table: "budgets",
        columns: "*",
        order: "created_at",
        ascending: false,
        methods: ["GET", "POST", "PATCH", "DELETE"],
        validate: validateBudget,
        label: "Anggaran"
    },

    transactions: {
        table: "transactions",
        columns: "*",
        order: "date",
        ascending: false,
        methods: ["GET", "POST", "PATCH", "DELETE"],
        validate: validateTransaction,
        label: "Transaksi"
    },

    bills: {
        table: "bills",
        columns: "*",
        order: "due_date",
        ascending: true,
        methods: ["GET", "POST", "PATCH", "DELETE"],
        validate: validateBill,
        label: "Tagihan"
    }
};

// ==========================================
// 2. MAIN API HANDLER
// ==========================================

export default async function handler(req, res) {

    res.setHeader("Cache-Control", "no-store");

    // API hanya tersedia untuk pengembangan lokal
    if (process.env.VERCEL_ENV !== "development") {
        return res.status(403).json({
            success: false,
            message: "API belum tersedia secara publik."
        });
    }

    try {

        const { resource } = req.query;

        if (
            typeof resource !== "string" ||
            !Object.hasOwn(resources, resource)
        ) {
            return res.status(400).json({
                success: false,
                message: "Resource tidak tersedia."
            });
        }

        const config = resources[resource];

        if (!config.methods.includes(req.method)) {

            res.setHeader("Allow", config.methods.join(", "));

            return res.status(405).json({
                success: false,
                message: "Method tidak diizinkan."
            });
        }

        switch (req.method) {

            case "GET":
                return await readData(config, res);

            case "POST":
                return await createData(config, req, res);

            case "PATCH":
                return await updateData(config, req, res);

            case "DELETE":
                return await deleteData(config, req, res);
        }

    } catch (error) {

        console.error("API Error:", error.code || error.name);

        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Data tersebut sudah tersedia."
            });
        }

        if (error.code === "23503") {
            return res.status(400).json({
                success: false,
                message: "Data referensi tidak valid."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Terjadi kesalahan pada server."
        });
    }
}

// ==========================================
// 3. VALIDASI UMUM
// ==========================================

function validBody(body) {
    return body &&
        typeof body === "object" &&
        !Array.isArray(body);
}

function validId(id) {
    return typeof id === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

function validOptionalId(id) {
    return id === null || validId(id);
}

function validMoney(value) {
    return Number.isFinite(value) &&
        value >= 0 &&
        value <= 999999999999.99;
}

function validDate(value) {

    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return false;
    }

    const date = new Date(value + "T00:00:00Z");

    return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
}

// ==========================================
// 4. VALIDASI KEBUTUHAN BARANG
// ==========================================

function validateNeed(body) {

    if (!validBody(body)) return null;

    const name = String(body.name ?? "").trim();
    const quantity = Number(body.quantity ?? 1);
    const price = Number(body.price ?? 0);

    const priority = body.priority ?? "penting";
    const status = body.status ?? "belum_dibeli";

    const ownership = body.ownership ?? "bersama";
    const paymentMethod = body.payment_method ?? "patungan";

    const categoryId = body.category_id || null;
    const assignedTo = body.assigned_to || null;
    const paidBy = body.paid_by || null;

    if (
        !name ||
        name.length > 200 ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 100000 ||
        !validMoney(price) ||
        !["wajib", "penting", "opsional"].includes(priority) ||
        !["belum_dibeli", "sudah_dibeli", "sudah_tersedia"].includes(status) ||
        !["bersama", "pribadi"].includes(ownership) ||
        !["patungan", "sendiri"].includes(paymentMethod) ||
        !validOptionalId(categoryId) ||
        !validOptionalId(assignedTo) ||
        !validOptionalId(paidBy)
    ) {
        return null;
    }

    return {
        name,
        quantity,
        price,
        priority,
        status,
        category_id: categoryId,
        ownership,
        assigned_to: assignedTo,
        paid_by: paidBy,
        payment_method: paymentMethod,
        notes: String(body.notes ?? "").slice(0, 2000)
    };
}

// ==========================================
// 5. VALIDASI ANGGARAN
// ==========================================

function validateBudget(body) {

    if (!validBody(body)) return null;

    const amount = Number(body.amount);
    const month = Number(body.month);
    const year = Number(body.year);

    if (
        body.amount == null ||
        body.amount === "" ||
        !validMoney(amount) ||
        !Number.isInteger(month) ||
        month < 1 ||
        month > 12 ||
        !Number.isInteger(year) ||
        year < 2000 ||
        year > 2100
    ) {
        return null;
    }

    return {
        amount,
        month,
        year
    };
}

// ==========================================
// 6. VALIDASI TRANSAKSI
// ==========================================

function validateTransaction(body) {

    if (!validBody(body)) return null;

    const title = String(body.title ?? "").trim();
    const type = body.type;
    const amount = Number(body.amount);

    const category = String(body.category ?? "").trim();
    const date = body.date;
    const memberId = body.member_id || null;

    if (
        !title ||
        title.length > 200 ||
        !["pemasukan", "pengeluaran"].includes(type) ||
        !validMoney(amount) ||
        amount <= 0 ||
        category.length > 100 ||
        !validDate(date) ||
        !validOptionalId(memberId)
    ) {
        return null;
    }

    return {
        title,
        type,
        amount,
        category,
        date,
        member_id: memberId,
        notes: String(body.notes ?? "").slice(0, 2000)
    };
}

// ==========================================
// 7. VALIDASI TAGIHAN
// ==========================================

function validateBill(body) {
    if (!validBody(body)) return null;

    const title = typeof body.title === "string" ? body.title.trim() : "";
    const amount = Number(body.amount);
    const dueDate = body.due_date;
    const status = body.status ?? "belum_bayar";
    const paidBy = body.paid_by ?? null;

    if (
        !title || title.length > 200 ||
        !["number", "string"].includes(typeof body.amount) ||
        String(body.amount).trim() === "" ||
        !validMoney(amount) ||
        !validDate(dueDate) ||
        !["belum_bayar", "lunas"].includes(status) ||
        !validOptionalId(paidBy)
    ) {
        return null;
    }

    return {
        title,
        amount,
        due_date: dueDate,
        status,
        paid_by: status === "lunas" ? paidBy : null,
        notes: String(body.notes ?? "").slice(0, 2000)
    };
}

// ==========================================
// 8. READ - MENGAMBIL DATA
// ==========================================

async function readData(config, res) {

    const { data, error } = await supabase
        .from(config.table)
        .select(config.columns)
        .eq("user_id", ownerId)
        .order(config.order, {
            ascending: config.ascending
        });

    if (error) throw error;

    return res.status(200).json({
        success: true,
        data
    });
}

// ==========================================
// 9. CREATE - MENAMBAHKAN DATA
// ==========================================

async function createData(config, req, res) {

    const payload = config.validate(req.body);

    if (!payload) {
        return res.status(400).json({
            success: false,
            message: "Data tidak valid."
        });
    }

    const { data, error } = await supabase
        .from(config.table)
        .insert({
            ...payload,
            user_id: ownerId
        })
        .select()
        .single();

    if (error) throw error;

    return res.status(201).json({
        success: true,
        message: `${config.label} berhasil ditambahkan.`,
        data
    });
}

// ==========================================
// 10. UPDATE - MEMPERBARUI DATA
// ==========================================

async function updateData(config, req, res) {

    const { id } = req.query;

    if (!validId(id) || !validBody(req.body)) {
        return res.status(400).json({
            success: false,
            message: "ID atau data tidak valid."
        });
    }

    // Ambil data lama agar PATCH tidak menghapus
    // nilai yang tidak dikirim oleh frontend.
    const { data: existing, error: readError } = await supabase
        .from(config.table)
        .select("*")
        .eq("id", id)
        .eq("user_id", ownerId)
        .maybeSingle();

    if (readError) throw readError;

    if (!existing) {
        return res.status(404).json({
            success: false,
            message: "Data tidak ditemukan."
        });
    }

    const payload = config.validate({
        ...existing,
        ...req.body
    });

    if (!payload) {
        return res.status(400).json({
            success: false,
            message: "Data tidak valid."
        });
    }

    const { data, error } = await supabase
        .from(config.table)
        .update(payload)
        .eq("id", id)
        .eq("user_id", ownerId)
        .select()
        .maybeSingle();

    if (error) throw error;

    if (!data) {
        return res.status(404).json({
            success: false,
            message: "Data tidak ditemukan."
        });
    }

    return res.status(200).json({
        success: true,
        message: `${config.label} berhasil diperbarui.`,
        data
    });
}

// ==========================================
// 11. DELETE - MENGHAPUS DATA
// ==========================================

async function deleteData(config, req, res) {

    const { id } = req.query;

    if (!validId(id)) {
        return res.status(400).json({
            success: false,
            message: "ID tidak valid."
        });
    }

    const { data, error } = await supabase
        .from(config.table)
        .delete()
        .eq("id", id)
        .eq("user_id", ownerId)
        .select("id")
        .maybeSingle();

    if (error) throw error;

    if (!data) {
        return res.status(404).json({
            success: false,
            message: "Data tidak ditemukan."
        });
    }

    return res.status(200).json({
        success: true,
        message: `${config.label} berhasil dihapus.`
    });
}

// ==========================================
// END OF KOST PLANNER 2.6 BACKEND API
// ==========================================
