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
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { platform } = await req.json();
    if (!platform) {
      return new Response(JSON.stringify({ error: "Platform required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: conn } = await supabase
      .from("social_connections")
      .select("*")
      .eq("platform", platform)
      .maybeSingle();

    if (!conn || !conn.access_token) {
      return new Response(
        JSON.stringify({ verified: false, reason: "No active connection token found." }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify token with Facebook Graph API
    const checkRes = await fetch(
      `https://graph.facebook.com/v18.0/me?access_token=${conn.access_token}`
    );
    const checkData = await checkRes.json();

    if (!checkRes.ok || checkData.error) {
      await supabase
        .from("platform_connections")
        .update({ status: "error", last_error: checkData.error?.message || "Token invalid" })
        .eq("platform", platform);

      return new Response(
        JSON.stringify({ verified: false, reason: checkData.error?.message || "Token invalid or expired." }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    await supabase
      .from("platform_connections")
      .update({ status: "verified", last_verified_at: new Date().toISOString(), last_error: null })
      .eq("platform", platform);

    return new Response(
      JSON.stringify({ verified: true, page_name: checkData.name, page_id: conn.page_id }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("verify-connection error:", err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
