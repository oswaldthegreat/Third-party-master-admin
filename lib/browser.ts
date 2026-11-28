import { createClient, type SupabaseClient } from "@supabase/supabase-js";
let client: SupabaseClient | undefined;
export function getBrowserClient(): SupabaseClient {
 const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if (!url || !key) throw new Error("Application configuration missing.");
 if (key.startsWith("sb_secret_")) throw new Error("Invalid public key configuration.");
 // The public key must be a publishable key; never use a service-role key.
 if (!key.startsWith("sb_publishable_")) throw new Error("A publishable key is required.");
 if (!client) client = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false}});
 return client;
}
