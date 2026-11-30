// @ts-nocheck
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://personal-performance-system-alpha.vercel.app",
  "https://upalakshya.com",
  "https://www.upalakshya.com",
  "https://jayadeep-koundinya-r.github.io",
  "http://localhost:5173",
  "http://localhost:8080",
  "capacitor://localhost",
  "https://localhost",
  "http://localhost",
];

function isAllowedOrigin(origin: string): boolean {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  return /^https:\/\/[a-z0-9-]+(?:--[a-z0-9-]+)?\.vercel\.app$/i.test(origin);
}

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("origin") || "";
  const allowOrigin = isAllowedOrigin(origin) ? origin : ALLOWED_ORIGINS[0];

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  };
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Invalid or expired session." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const dailyApiKey = Deno.env.get("DAILY_API_KEY");

    const body = await req.json().catch(() => ({}));
    const { roomId, roomName } = body;

    if (!roomId) {
      return new Response(
        JSON.stringify({ error: "Missing required 'roomId' in request body." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!dailyApiKey) {
      // Graceful fallback for local development or before API key is saved
      return new Response(
        JSON.stringify({
          fallback: true,
          message: "DAILY_API_KEY is not configured in Supabase secrets. Please set DAILY_API_KEY.",
          url: null,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Sanitize room name for Daily (letters, numbers, hyphens, max 40 chars)
    const sanitizedId = String(roomId).replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 30);
    const dailyRoomName = `pps-${sanitizedId}`;

    // 1. Check if room already exists
    const checkRes = await fetch(`https://api.daily.co/v1/rooms/${dailyRoomName}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${dailyApiKey}`,
        "Content-Type": "application/json",
      },
    });

    if (checkRes.ok) {
      const existing = await checkRes.json();
      return new Response(
        JSON.stringify({
          url: existing.url,
          name: existing.name,
          domain: existing.domain || "",
          fallback: false,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. Create room with 24h expiration
    const expEpoch = Math.floor(Date.now() / 1000) + 86400; // 24 hours
    const createRes = await fetch("https://api.daily.co/v1/rooms", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${dailyApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: dailyRoomName,
        privacy: "public",
        properties: {
          exp: expEpoch,
          enable_chat: false,
          enable_screenshare: true,
          start_video_off: false,
          start_audio_off: false,
          eject_at_room_exp: true,
        },
      }),
    });

    if (!createRes.ok) {
      const errText = await createRes.text();
      console.error("Daily API Create Room error:", errText);
      return new Response(
        JSON.stringify({
          error: "Failed to create Daily.co room",
          details: errText,
          fallback: true,
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const created = await createRes.json();
    return new Response(
      JSON.stringify({
        url: created.url,
        name: created.name,
        domain: created.domain || "",
        fallback: false,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("create-daily-room edge function error:", err);
    return new Response(
      JSON.stringify({ error: err.message || "Internal server error", fallback: true }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
