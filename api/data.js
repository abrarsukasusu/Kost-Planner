
/* ==========================================
   KOST PLANNER 2.7.1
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

    expense_splits: {
        table: "expense_splits",
        columns: "*",
        order: "created_at",
        ascending: false,
        methods: ["GET", "POST", "PATCH", "DELETE"]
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
    console.log("VERCEL_ENV:", process.env.VERCEL_ENV);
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

        if (resource === "expense_splits") {
            return await handleSplits(req, res, config);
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

    if (config.table === "transactions" && (Number(existing.amount) !== payload.amount || existing.type !== payload.type || existing.member_id !== payload.member_id)) {
        const {data: linked, error: linkedError} = await supabase.from("expense_splits").select("id").eq("user_id",ownerId).eq("transaction_id",id).limit(1);
        if (linkedError) throw linkedError;
        if (linked.length) return res.status(409).json({success:false,message:"Hapus patungan terlebih dahulu sebelum mengubah nominal, jenis atau pembayar."});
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

    if (config.table === "transactions") {
        const {data: linked, error: linkedError} = await supabase.from("expense_splits").select("id").eq("user_id",ownerId).eq("transaction_id",id).limit(1);
        if (linkedError) throw linkedError;
        if (linked.length) return res.status(409).json({success:false,message:"Hapus patungan terlebih dahulu."});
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
// END OF KOST PLANNER 2.7.1 BACKEND API
// ==========================================

// Patungan: satu kelompok pembagian per transaksi.
async function handleSplits(req, res, config) {
    const fail = (status, message) => res.status(status).json({success:false, message});
    if (req.method === "GET") return readData(config, res);
    if (req.method === "PATCH") {
        const { id } = req.query;
        if (!validId(id) || !validBody(req.body) ||
            !["lunas", "belum_lunas"].includes(req.body.status) ||
            Object.keys(req.body).some(k => k !== "status")) return fail(400, "Status atau ID tidak valid.");
        const {data: split,error: splitError} = await supabase.from(config.table).select("*").eq("user_id",ownerId).eq("id",id).maybeSingle();
        if (splitError) throw splitError;
        if (!split) return fail(404,"Patungan tidak ditemukan.");
        const {data: parent,error: parentError} = await supabase.from("transactions").select("id,type,amount,member_id").eq("user_id",ownerId).eq("id",split.transaction_id).maybeSingle();
        if (parentError) throw parentError;
        const {data: group,error: groupError} = await supabase.from(config.table).select("member_id,amount").eq("user_id",ownerId).eq("transaction_id",split.transaction_id);
        if (groupError) throw groupError;
        if (!parent || parent.type !== "pengeluaran" || group.length !== 2 || !group.some(r=>r.member_id===parent.member_id) || group.reduce((a,r)=>a+Math.round(Number(r.amount)*100),0)!==Math.round(Number(parent.amount)*100)) return fail(409,"Data patungan tidak konsisten atau pembayar belum ditentukan.");
        if ((split.member_id===parent.member_id || Number(split.amount)===0) && req.body.status!=="lunas") return fail(400,"Bagian pembayar atau bagian nol otomatis lunas.");
        const {data,error} = await supabase.from(config.table).update({status:req.body.status})
            .eq("user_id",ownerId).eq("id",id).select().maybeSingle();
        if (error) throw error;
        if (!data) return fail(404,"Patungan tidak ditemukan.");
        return res.status(200).json({success:true,data});
    }
    if (req.method === "DELETE") {
        const { transaction_id } = req.query;
        if (!validId(transaction_id)) return fail(400,"ID transaksi tidak valid.");
        const {data,error} = await supabase.from(config.table).delete()
            .eq("user_id",ownerId).eq("transaction_id",transaction_id).select("id");
        if (error) throw error;
        if (!data.length) return fail(404,"Patungan tidak ditemukan.");
        return res.status(200).json({success:true,message:"Kelompok patungan dihapus."});
    }
    const body = req.body;
    if (!validBody(body) || !validId(body.transaction_id) || !Array.isArray(body.member_ids) ||
        body.member_ids.length !== 2 || !body.member_ids.every(validId) ||
        new Set(body.member_ids.map(x=>x.toLowerCase())).size !== 2 ||
        !["equal","custom"].includes(body.mode)) return fail(400,"Data pembagian tidak valid.");
    const {data:tx,error:txError} = await supabase.from("transactions").select("id,type,amount,member_id")
        .eq("user_id",ownerId).eq("id",body.transaction_id).maybeSingle();
    if (txError) throw txError;
    if (!tx || tx.type !== "pengeluaran") return fail(400,"Pilih transaksi pengeluaran yang valid.");
    const {data:members,error:memberError} = await supabase.from("members").select("id")
        .eq("user_id",ownerId).in("id",body.member_ids);
    if (memberError) throw memberError;
    if (members.length !== 2) return fail(400,"Penghuni tidak valid.");
    if (!members.some(m=>m.id===tx.member_id)) return fail(400,"Tentukan pembayar transaksi terlebih dahulu.");
    const cents = Math.round(Number(tx.amount)*100);
    if (!Number.isSafeInteger(cents) || cents <= 0) return fail(400,"Nominal transaksi tidak valid.");
    let parts = [Math.floor(cents/2), cents-Math.floor(cents/2)];
    if (body.mode === "custom") {
        if (!Array.isArray(body.amounts) || body.amounts.length !== 2 || !body.amounts.every(x=>
            typeof x === "number" && validMoney(x) && Math.abs(x*100-Math.round(x*100)) < 0.01))
            return fail(400,"Nominal pembagian tidak valid.");
        parts = body.amounts.map(x=>Math.round(x*100));
        if (parts[0]+parts[1] !== cents) return fail(400,"Total pembagian harus sama dengan nominal transaksi.");
    }
    const {data:existing,error:existingError} = await supabase.from(config.table).select("id")
        .eq("user_id",ownerId).eq("transaction_id",tx.id).limit(1);
    if (existingError) throw existingError;
    if (existing.length) return fail(409,"Transaksi sudah memiliki patungan.");
    const rows = body.member_ids.map((member_id,i)=>({user_id:ownerId,transaction_id:tx.id,member_id,amount:parts[i]/100,status:member_id===tx.member_id||parts[i]===0?"lunas":"belum_lunas"}));
    const {data,error} = await supabase.from(config.table).insert(rows).select();
    if (error) throw error;
    return res.status(201).json({success:true,data});
}
