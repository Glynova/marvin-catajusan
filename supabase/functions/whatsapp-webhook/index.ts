import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-hub-signature-256",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const verifyToken = Deno.env.get("META_VERIFY_TOKEN") || "glynova_fb_verify_2024";

  if (req.method === "GET") {
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");

    console.log(`[whatsapp-webhook] GET verify: mode=${mode}, token=${token}, expected=${verifyToken}`);

    if (mode === "subscribe" && token === verifyToken) {
      console.log("[whatsapp-webhook] Verification successful!");
      return new Response(challenge || "", { status: 200, headers: { "Content-Type": "text/plain", ...corsHeaders } });
    }
    return new Response("Forbidden", { status: 403, headers: corsHeaders });
  }

  if (req.method === "POST") {
    try {
      const rawText = await req.text();
      console.log("whatsapp event:", rawText);
    } catch (err) {
      console.error("whatsapp event parse error:", err);
    }
    return new Response("EVENT_RECEIVED", { status: 200, headers: corsHeaders });
  }

  return new Response("Method not allowed", { status: 405, headers: corsHeaders });
});
