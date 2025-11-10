// Edge Function untuk cleanup notifikasi game invitation yang sudah expired
// Dijalankan secara periodik via cron untuk memastikan cleanup berjalan meskipun user tidak aktif

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface CleanupResult {
  success: boolean;
  cleanedCount: number;
  timestamp: string;
  error?: string;
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Create Supabase client with service role key for admin operations
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    console.log("🧹 Starting expired game notifications cleanup...");

    // Call the cleanup RPC function
    const { data: cleanedCount, error } = await supabase.rpc(
      "cleanup_expired_game_notifications"
    );

    if (error) {
      console.error("❌ Error calling cleanup function:", error);
      throw error;
    }

    const result: CleanupResult = {
      success: true,
      cleanedCount: cleanedCount || 0,
      timestamp: new Date().toISOString(),
    };

    console.log(
      `✅ Cleanup completed: ${result.cleanedCount} profiles updated`
    );

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("❌ Cleanup function error:", error);

    const errorResult: CleanupResult = {
      success: false,
      cleanedCount: 0,
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : "Unknown error",
    };

    return new Response(JSON.stringify(errorResult), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});

/* 
 * DEPLOYMENT INSTRUCTIONS:
 * 
 * 1. Deploy this Edge Function:
 *    supabase functions deploy cleanup-expired-notifications
 * 
 * 2. Set up cron schedule in Supabase Dashboard:
 *    - Go to Edge Functions → cleanup-expired-notifications
 *    - Enable "Cron" schedule
 *    - Set schedule: "*/15 * * * *" (every 15 minutes)
 *    - Or use: "0 * * * *" (every hour)
 * 
 * 3. Alternative: Use external cron service
 *    - Call: POST https://[project-ref].supabase.co/functions/v1/cleanup-expired-notifications
 *    - Header: Authorization: Bearer [anon-key]
 * 
 * 4. Test manually:
 *    curl -X POST https://[project-ref].supabase.co/functions/v1/cleanup-expired-notifications \
 *      -H "Authorization: Bearer [anon-key]"
 */


