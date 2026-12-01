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
    const appId = Deno.env.get("META_APP_ID");
    const appSecret = Deno.env.get("META_APP_SECRET");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");

    const missing: string[] = [];
    if (!appId) missing.push("META_APP_ID");
    if (!appSecret) missing.push("META_APP_SECRET");
    if (!supabaseUrl) missing.push("SUPABASE_URL");

    if (missing.length > 0) {
      const errMessage = `Missing required environment variable(s): ${missing.join(", ")}. Please configure them in Supabase Edge Function Secrets.`;
      console.error(`[fb-oauth-start] Error: ${errMessage}`);
      return new Response(
        JSON.stringify({ error: errMessage }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let frontendUrl = "https://ais-dev-mwdh3kl53b7fhqc4z5onym-924810279337.asia-northeast1.run.app";
    try {
      const body = await req.json().catch(() => ({}));
      if (body.frontend_url) {
        frontendUrl = body.frontend_url;
      }
    } catch {
      // ignore
    }

    const redirectUri = `${supabaseUrl}/functions/v1/fb-oauth-callback`;
    const state = crypto.randomUUID();

    const serviceClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    await serviceClient.from("webhook_logs").insert({
      platform: "facebook_oauth_start",
      signature_valid: true,
      payload: { state, redirect_uri: redirectUri, frontend_url: frontendUrl },
    });

    const scopes = [
      "pages_show_list",
      "pages_messaging",
      "pages_manage_metadata",
      "pages_read_engagement",
      "pages_read_user_content",
      "pages_manage_engagement",
    ].join(",");

    const authUrl = `https://www.facebook.com/v21.0/dialog/oauth?client_id=${appId}&redirect_uri=${encodeURIComponent(
      redirectUri
    )}&state=${state}&response_type=code&scope=${encodeURIComponent(scopes)}`;

    return new Response(
      JSON.stringify({ url: authUrl, debug: { reachable: true, env_present: true } }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("[fb-oauth-start] Uncaught error:", err);
    return new Response(
      JSON.stringify({ error: err.message || "Internal server error during OAuth start" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
