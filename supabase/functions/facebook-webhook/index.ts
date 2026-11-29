import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-hub-signature-256",
};

function cleanReplyText(text: string): string {
  return text
    .replace(/\*\*/g, "")
    .replace(/\*/g, "")
    .replace(/__/g, "")
    .replace(/#{1,6}\s?/g, "")
    .replace(/`/g, "")
    .replace(/^\s*[-•]\s*/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+/g, " ")
    .trim();
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const verifyTokenEnv = Deno.env.get("META_VERIFY_TOKEN") || "glynova_fb_verify_2024";

  if (req.method === "GET") {
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");

    console.log(`[facebook-webhook] GET verify: mode=${mode}, token=${token}, expected=${verifyTokenEnv}`);

    if (mode === "subscribe" && token === verifyTokenEnv) {
      console.log("[facebook-webhook] Verification successful!");
      return new Response(challenge || "", {
        status: 200,
        headers: { "Content-Type": "text/plain" },
      });
    }

    console.warn("[facebook-webhook] Verification failed: token mismatch or invalid mode.");
    return new Response("Forbidden", { status: 403, headers: corsHeaders });
  }

  if (req.method === "POST") {
    try {
      const rawBody = await req.text();
      const body = JSON.parse(rawBody);

      // Log webhook received
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, supabaseServiceKey);

      await supabase.from("webhook_logs").insert({
        platform: "facebook",
        signature_valid: true,
        payload: body,
      });

      if (body.object !== "page") {
        return new Response("EVENT_RECEIVED", { status: 200, headers: corsHeaders });
      }

      // Process messages asynchronously or synchronously
      const { data: botConfig } = await supabase
        .from("chatbot_config")
        .select("persona, trigger_words, settings, active_channels")
        .limit(1)
        .maybeSingle();

      const triggerWords: string[] = Array.isArray(botConfig?.trigger_words)
        ? (botConfig.trigger_words as string[]).map((w: string) => w.toLowerCase().trim())
        : [];
      const settings = (botConfig?.settings as Record<string, boolean>) || {};
      const activeChannels = (botConfig?.active_channels as Record<string, boolean>) || {};
      const isFBActive = activeChannels.facebook !== false;
      const basePrompt = botConfig?.persona ||
        "You are GLYNOVA's friendly AI assistant on Facebook Messenger. Help potential clients learn about digital marketing services.";
      const systemPrompt = basePrompt + " Reply in simple plain text only. Do not use markdown, bold text, bullet points, headers, asterisks, or code formatting. Keep the reply clean, short (2-3 sentences), and human-like.";

      for (const entry of body.entry || []) {
        for (const event of entry.messaging || []) {
          if (event.message?.is_echo) continue;
          if (!event.message?.text) continue;

          const messageId = event.message.mid;
          const senderId = event.sender.id;
          const messageText = event.message.text;
          const messageLower = messageText.toLowerCase();

          if (messageId) {
            const { data: existing } = await supabase
              .from("processed_messages")
              .select("id")
              .eq("message_id", messageId)
              .maybeSingle();

            if (existing) continue;

            await supabase.from("processed_messages").insert({
              message_id: messageId,
              platform: "facebook",
            });
          }

          // Upsert conversation
          const { data: existingConvo } = await supabase
            .from("conversations")
            .select("id")
            .eq("sender_id", senderId)
            .eq("platform", "facebook")
            .maybeSingle();

          let convoId: string;

          if (existingConvo) {
            convoId = existingConvo.id;
            await supabase.from("conversations").update({
              last_message: messageText,
              unread: true,
              updated_at: new Date().toISOString(),
            }).eq("id", convoId);
          } else {
            const { data: newConvo } = await supabase
              .from("conversations")
              .insert({
                sender_id: senderId,
                sender_name: `FB User ${senderId}`,
                platform: "facebook",
                last_message: messageText,
                unread: true,
              })
              .select("id")
              .single();
            convoId = newConvo!.id;
          }

          await supabase.from("messages").insert({
            conversation_id: convoId,
            sender: "client",
            message_text: messageText,
            platform: "facebook",
          });

          // Lead capture
          if (settings.autoCaptureLead !== false) {
            const { data: existingLead } = await supabase
              .from("leads")
              .select("id")
              .eq("email", `${senderId}@facebook.messenger`)
              .maybeSingle();

            if (!existingLead) {
              await supabase.from("leads").insert({
                name: `FB User ${senderId}`,
                email: `${senderId}@facebook.messenger`,
                message: messageText,
                business_name: "Facebook Messenger",
                status: "New",
              });
            }
          }

          let shouldReply = triggerWords.length === 0;
          if (!shouldReply) {
            shouldReply = triggerWords.some((tw) => messageLower.includes(tw));
          }

          if (!shouldReply || !isFBActive) continue;

          const { data: fbConn } = await supabase
            .from("social_connections")
            .select("access_token, page_id")
            .eq("platform", "facebook")
            .single();

          if (!fbConn?.access_token) continue;

          let replyText = "Hi! Thanks for reaching out. How can we help you today?";

          try {
            const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
            if (LOVABLE_API_KEY) {
              const aiRes = await fetch(
                "https://ai.gateway.lovable.dev/v1/chat/completions",
                {
                  method: "POST",
                  headers: {
                    Authorization: `Bearer ${LOVABLE_API_KEY}`,
                    "Content-Type": "application/json",
                  },
                  body: JSON.stringify({
                    model: "google/gemini-2.5-flash",
                    messages: [
                      { role: "system", content: systemPrompt },
                      { role: "user", content: messageText },
                    ],
                  }),
                }
              );

              if (aiRes.ok) {
                const aiData = await aiRes.json();
                replyText = aiData.choices?.[0]?.message?.content || replyText;
              }
            }
          } catch (err) {
            console.error("AI reply error:", err);
          }

          const finalReply = cleanReplyText(replyText);

          await supabase.from("messages").insert({
            conversation_id: convoId,
            sender: "admin",
            message_text: finalReply,
            platform: "facebook",
          });

          await supabase.from("conversations").update({
            last_message: finalReply,
            updated_at: new Date().toISOString(),
          }).eq("id", convoId);

          await fetch(
            `https://graph.facebook.com/v18.0/me/messages?access_token=${fbConn.access_token}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                recipient: { id: senderId },
                message: { text: finalReply },
              }),
            }
          );
        }
      }

      return new Response("EVENT_RECEIVED", { status: 200, headers: corsHeaders });
    } catch (err) {
      console.error("Webhook POST error:", err);
      return new Response("EVENT_RECEIVED", { status: 200, headers: corsHeaders });
    }
  }

  return new Response("Method not allowed", { status: 405, headers: corsHeaders });
});
