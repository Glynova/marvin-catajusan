import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    const clientKey = Deno.env.get("TIKTOK_CLIENT_KEY");
    const clientSecret = Deno.env.get("TIKTOK_CLIENT_SECRET");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");

    const missing: string[] = [];
    if (!clientKey) missing.push("TIKTOK_CLIENT_KEY");
    if (!clientSecret) missing.push("TIKTOK_CLIENT_SECRET");
    if (!supabaseUrl) missing.push("SUPABASE_URL");

    if (missing.length > 0) {
      const errMessage = `Missing required TikTok environment variable(s): ${missing.join(", ")}. Please configure them in Supabase Edge Function Secrets.`;
      return new Response(
        JSON.stringify({ error: errMessage }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const redirectUri = `${supabaseUrl}/functions/v1/tiktok-oauth-callback`;
    const state = crypto.randomUUID();

    const authUrl = `https://www.tiktok.com/v2/auth/authorize/?client_key=${clientKey}&scope=user.info.basic,video.list&response_type=code&redirect_uri=${encodeURIComponent(
      redirectUri
    )}&state=${state}`;

    return new Response(
      JSON.stringify({ url: authUrl, debug: { reachable: true, env_present: true } }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message || "Internal server error during TikTok OAuth start" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
