import { supabase, ownerId } from "../lib/supabase.js";

export default async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");

    try {
        // Mengambil catatan dari Supabase
        if (req.method === "GET") {
            const { data, error } = await supabase
                .from("kost_notes")
                .select("content, updated_at")
                .eq("user_id", ownerId)
                .maybeSingle();

            if (error) throw error;

            return res.status(200).json({
                success: true,
                data: data || null
            });
        }

        // Menyimpan atau memperbarui catatan
        if (req.method === "PUT") {
            const content = req.body?.content;

            if (
                typeof content !== "string" ||
                content.length > 10000
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Catatan tidak valid."
                });
            }

            const { data, error } = await supabase
                .from("kost_notes")
                .upsert({
                    user_id: ownerId,
                    content: content,
                    updated_at: new Date().toISOString()
                }, {
                    onConflict: "user_id"
                })
                .select("content, updated_at")
                .single();

            if (error) throw error;

            return res.status(200).json({
                success: true,
                message: "Catatan berhasil disimpan.",
                data
            });
        }

        res.setHeader("Allow", "GET, PUT");

        return res.status(405).json({
            success: false,
            message: "Method tidak diizinkan."
        });

    } catch (error) {
        console.error("Notes API Error:", error.code || error.name);

        return res.status(500).json({
            success: false,
            message: "Gagal mengakses catatan."
        });
    }
}