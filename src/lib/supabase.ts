import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

const supabaseUrl = process.env.PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    "PUBLIC_SUPABASE_URL atau PUBLIC_SUPABASE_PUBLISHABLE_KEY belum terbaca dari .env"
  );
}

export const supabase = createClient<Database>(supabaseUrl, supabaseKey);