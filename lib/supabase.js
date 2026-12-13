// ==========================================
// KOST PLANNER - SUPABASE CONNECTION
// ==========================================

import { createClient } from "@supabase/supabase-js";

// 1. Environment variables
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY;

export const ownerId = process.env.KOST_OWNER_ID;

// 2. Validasi konfigurasi
if (!supabaseUrl || !supabaseKey || !ownerId) {
    throw new Error("Konfigurasi Supabase belum lengkap.");
}

// 3. Membuat koneksi database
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
