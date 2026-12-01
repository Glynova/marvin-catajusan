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

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");
  const errorDescription = url.searchParams.get("error_description");

  let frontendBase = "https://ais-dev-mwdh3kl53b7fhqc4z5onym-924810279337.asia-northeast1.run.app";
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl!, supabaseServiceKey);

  if (state) {
    try {
      const { data: logData } = await supabase
        .from("webhook_logs")
        .select("payload")
        .eq("platform", "facebook_oauth_start")
        .order("created_at", { ascending: false })
        .limit(10);

      if (logData) {
        const found = logData.find((l: any) => l.payload?.state === state);
        if (found?.payload?.frontend_url) {
          frontendBase = found.payload.frontend_url;
        }
      }
    } catch {
      // fallback
    }
  }

  const frontendUrl = `${frontendBase}/admin/social`;

  if (error || !code) {
    console.error(`[fb-oauth-callback] OAuth error: ${error} - ${errorDescription}`);
    return Response.redirect(`${frontendUrl}?error=${encodeURIComponent(errorDescription || error || "oauth_denied")}`, 302);
  }

  try {
    const appId = Deno.env.get("META_APP_ID");
    const appSecret = Deno.env.get("META_APP_SECRET");

    if (!appId || !appSecret || !supabaseUrl) {
      throw new Error("Missing Meta OAuth environment variables on server.");
    }

    const redirectUri = `${supabaseUrl}/functions/v1/fb-oauth-callback`;

    // 1. Exchange code for user access token
    const tokenRes = await fetch(
      `https://graph.facebook.com/v21.0/oauth/access_token?client_id=${appId}&redirect_uri=${encodeURIComponent(
        redirectUri
      )}&client_secret=${appSecret}&code=${code}`
    );
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(tokenData.error?.message || "Failed to exchange authorization code for token");
    }
    const userAccessToken = tokenData.access_token;

    // 2. Fetch managed pages
    const pagesRes = await fetch(
      `https://graph.facebook.com/v21.0/me/accounts?access_token=${userAccessToken}`
    );
    const pagesData = await pagesRes.json();
    const pages = pagesData.data || [];

    if (pages.length === 0) {
      throw new Error("No Facebook Pages found associated with this Meta account.");
    }

    const page = pages[0];
    const pageId = page.id;
    const pageName = page.name;
    const pageAccessToken = page.access_token;

    // 3. Subscribe page to app webhook
    const subRes = await fetch(
      `https://graph.facebook.com/v21.0/${pageId}/subscribed_apps?subscribed_fields=messages,messaging_postbacks,messaging_referrals,feed,mention&access_token=${pageAccessToken}`,
      { method: "POST" }
    );
    const subData = await subRes.json();
    console.log("[fb-oauth-callback] Page subscription response:", subData);

    // 4. Save connection and secret server-side
    const { data: conn, error: connErr } = await supabase
      .from("platform_connections")
      .upsert({
        platform: "facebook",
        page_id: pageId,
        display_name: pageName,
        status: "verified",
        last_verified_at: new Date().toISOString(),
        last_error: null,
      }, { onConflict: "platform" })
      .select("id")
      .single();

    if (connErr) throw connErr;

    const maskedSecret = `EAAB••••${pageAccessToken.slice(-4)}`;
    await supabase.from("platform_secrets").upsert({
      connection_id: conn.id,
      key_name: "page_access_token",
      encrypted_value: maskedSecret,
    }, { onConflict: "connection_id,key_name" });

    // Update social_connections for legacy frontend compatibility
    await supabase.from("social_connections").upsert({
      platform: "facebook",
      page_id: pageId,
      access_token: pageAccessToken,
      connected: true,
      updated_at: new Date().toISOString(),
    }, { onConflict: "platform" });

    return Response.redirect(`${frontendUrl}?connected=facebook&page=${encodeURIComponent(pageName)}`, 302);
  } catch (err) {
    console.error("[fb-oauth-callback] Error:", err);
    return Response.redirect(`${frontendUrl}?error=${encodeURIComponent(err.message)}`, 302);
  }
});
