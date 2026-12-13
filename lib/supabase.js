// ==========================================
// KOST PLANNER - SUPABASE CONNECTION
// ==========================================

import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

// 1. Memuat environment variables
dotenv.config({
    path: ".env.local"
});

// 2. Konfigurasi Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY;

export const ownerId = process.env.KOST_OWNER_ID;

// 3. Validasi konfigurasi
if (!supabaseUrl || !supabaseKey || !ownerId) {
    throw new Error("Konfigurasi Supabase belum lengkap.");
}

// 4. Membuat koneksi database
export const supabase = createClient(
    supabaseUrl,
    supabaseKey,
    {
        auth: {
            persistSession: false,
            autoRefreshToken: false
        }
    }
);
