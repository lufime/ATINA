import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const ADMIN_ORIGIN = "https://lufime.github.io";
const MAX_CONTENT_CHARS = 2_000_000;
const SHARE_TTL_SECONDS = 24 * 60 * 60;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Vary": "Origin",
};
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
function hex(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
function base64url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
async function sha256(value: string) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
}
function serviceClient() {
  if (!SUPABASE_URL || !SERVICE_KEY) throw new Error("Serviço temporariamente indisponível.");
  return createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
async function createShare(req: Request) {
  if (req.headers.get("origin") !== ADMIN_ORIGIN) return json({ error: "Origem não autorizada." }, 403);
  const authorization = req.headers.get("authorization") ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match || !ANON_KEY) return json({ error: "Autenticação necessária." }, 401);

  const authClient = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(match[1]);
  if (authError || !authData.user) return json({ error: "Sessão inválida ou expirada." }, 401);

  const db = serviceClient();
  const { data: admin, error: adminError } = await db
    .from("atina_error_report_admins")
    .select("user_id")
    .eq("user_id", authData.user.id)
    .maybeSingle();
  if (adminError) return json({ error: "Não foi possível validar as permissões administrativas." }, 503);
  if (!admin) return json({ error: "Acesso reservado à administração." }, 403);

  let payload: { content?: unknown };
  try { payload = await req.json(); } catch { return json({ error: "Pedido inválido." }, 400); }
  if (typeof payload.content !== "string" || payload.content.trim().length === 0) {
    return json({ error: "O relatório está vazio." }, 400);
  }
  if (payload.content.length > MAX_CONTENT_CHARS) return json({ error: "O relatório excede o limite de 2 MB." }, 413);

  const token = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256(token);
  const expiresAt = new Date(Date.now() + SHARE_TTL_SECONDS * 1000).toISOString();

  const { error: cleanupError } = await db
    .from("atina_chatgpt_report_shares")
    .delete()
    .lte("expires_at", new Date().toISOString());
  if (cleanupError) return json({ error: "Não foi possível preparar a partilha segura." }, 503);

  const { error: insertError } = await db.from("atina_chatgpt_report_shares").insert({
    token_hash: tokenHash,
    report_content: payload.content,
    created_by: authData.user.id,
    expires_at: expiresAt,
  });
  if (insertError) return json({ error: "Não foi possível guardar temporariamente o relatório." }, 503);

  return json({
    url: SUPABASE_URL + "/functions/v1/atina-chatgpt-report-share?token=" + encodeURIComponent(token),
    expires_at: expiresAt,
    expires_in_seconds: SHARE_TTL_SECONDS,
  }, 201);
}
async function readShare(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return new Response("Ligação inválida ou expirada.", {
      status: 404, headers: { ...cors, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  const db = serviceClient();
  const tokenHash = await sha256(token);
  const { data, error } = await db
    .from("atina_chatgpt_report_shares")
    .select("report_content")
    .eq("token_hash", tokenHash)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error || !data) {
    return new Response("Ligação inválida ou expirada.", {
      status: 404, headers: { ...cors, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  return new Response(data.report_content, {
    status: 200,
    headers: {
      ...cors,
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": 'inline; filename="ATINA_analise_completa_ChatGPT.txt"',
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    const origin = req.headers.get("origin") ?? "";
    if (origin !== ADMIN_ORIGIN) return new Response(null, { status: 403, headers: cors });
    return new Response("ok", { headers: cors });
  }
  try {
    if (req.method === "POST") return await createShare(req);
    if (req.method === "GET") return await readShare(req);
    return json({ error: "Método não permitido." }, 405);
  } catch (error) {
    console.error("[atina-chatgpt-report-share] request failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "Falha interna ao processar a partilha." }, 500);
  }
});
