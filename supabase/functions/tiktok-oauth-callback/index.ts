import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");
  const errorDescription = url.searchParams.get("error_description");

  const frontendUrl = Deno.env.get("FRONTEND_URL") || "https://ais-dev-mwdh3kl53b7fhqc4z5onym-924810279337.asia-northeast1.run.app/admin/social";

  if (error || !code) {
    return Response.redirect(`${frontendUrl}?error=${encodeURIComponent(errorDescription || error || "tiktok_oauth_denied")}`, 302);
  }

  try {
    const clientKey = Deno.env.get("TIKTOK_CLIENT_KEY");
    const clientSecret = Deno.env.get("TIKTOK_CLIENT_SECRET");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");

    if (!clientKey || !clientSecret || !supabaseUrl) {
      throw new Error("Missing TikTok OAuth environment variables.");
    }

    const redirectUri = `${supabaseUrl}/functions/v1/tiktok-oauth-callback`;

    const tokenRes = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: clientKey,
        client_secret: clientSecret,
        code: code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || "Failed to exchange TikTok code for token");
    }

    const accessToken = tokenData.access_token;
    const openId = tokenData.open_id || "tiktok_user";

    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    await supabase.from("social_connections").upsert({
      platform: "tiktok",
      page_id: openId,
      access_token: accessToken,
      connected: true,
      updated_at: new Date().toISOString(),
    }, { onConflict: "platform" });

    return Response.redirect(`${frontendUrl}?connected=tiktok&page=TikTok+Account`, 302);
  } catch (err) {
    return Response.redirect(`${frontendUrl}?error=${encodeURIComponent(err.message)}`, 302);
  }
});
