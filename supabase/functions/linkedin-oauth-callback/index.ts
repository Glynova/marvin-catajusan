import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req) => {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");
  const errorDescription = url.searchParams.get("error_description");

  const frontendUrl = Deno.env.get("FRONTEND_URL") || "https://ais-dev-mwdh3kl53b7fhqc4z5onym-924810279337.asia-northeast1.run.app/admin/social";

  if (error || !code) {
    return Response.redirect(`${frontendUrl}?error=${encodeURIComponent(errorDescription || error || "linkedin_oauth_denied")}`, 302);
  }

  try {
    const clientId = Deno.env.get("LINKEDIN_CLIENT_ID");
    const clientSecret = Deno.env.get("LINKEDIN_CLIENT_SECRET");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");

    if (!clientId || !clientSecret || !supabaseUrl) {
      throw new Error("Missing LinkedIn OAuth environment variables.");
    }

    const redirectUri = `${supabaseUrl}/functions/v1/linkedin-oauth-callback`;

    const tokenRes = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || "Failed to exchange LinkedIn code for token");
    }

    const accessToken = tokenData.access_token;

    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    await supabase.from("social_connections").upsert({
      platform: "linkedin",
      page_id: "linkedin_user",
      access_token: accessToken,
      connected: true,
      updated_at: new Date().toISOString(),
    }, { onConflict: "platform" });

    return Response.redirect(`${frontendUrl}?connected=linkedin&page=LinkedIn+Account`, 302);
  } catch (err) {
    return Response.redirect(`${frontendUrl}?error=${encodeURIComponent(err.message)}`, 302);
  }
});
