// Meu, Formigueiro — recuperação de senha por código enviado ao e-mail de recuperação.
// POST { action: "send", username }                  -> envia código de 6 dígitos (vale 10 min)
// POST { action: "reset", username, code, password } -> troca a senha
// Segredos: SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (automáticos),
//           RESEND_API_KEY e RESEND_FROM (para enviar e-mail; sem eles o envio fica desativado).
import { createClient } from "npm:@supabase/supabase-js@2";
import { decryptEmail } from "./cripto.ts";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const RESEND_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const RESEND_FROM = Deno.env.get("RESEND_FROM") ?? "";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function sixDigits() {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
  return String(n).padStart(6, "0");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  let body: { action?: string; username?: string; code?: string; password?: string };
  try { body = await req.json(); } catch { return json({ error: "Pedido inválido." }, 400); }
  const username = String(body.username ?? "").trim().toLowerCase();
  if (!/^[a-z0-9_.-]{3,20}$/.test(username)) return json({ error: "Usuário inválido." }, 400);

  const { data: profile } = await admin
    .from("profiles").select("user_id, recovery_email").eq("username", username).maybeSingle();

  if (body.action === "send") {
    if (!RESEND_KEY || !RESEND_FROM) return json({ error: "A recuperação por e-mail ainda não está ativada." }, 503);
    // resposta genérica: não revela se a conta existe ou tem e-mail
    const email = profile ? await decryptEmail(profile.recovery_email) : null;
    if (!profile || !email) return json({ ok: true });
    const { data: prev } = await admin.from("reset_codes").select("sent_at").eq("user_id", profile.user_id).maybeSingle();
    if (prev && Date.now() - Date.parse(prev.sent_at) < 60_000) return json({ error: "Espere um minuto para pedir outro código." }, 429);

    const code = sixDigits();
    await admin.from("reset_codes").upsert({
      user_id: profile.user_id,
      code_hash: await sha256(profile.user_id + ":" + code),
      expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
      attempts: 0,
      sent_at: new Date().toISOString(),
    });
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: RESEND_FROM,
        to: [email],
        subject: "Seu código do Meu, Formigueiro",
        text: `Olá, ${username}!\n\nSeu código para criar uma nova senha é: ${code}\n\nEle vale por 10 minutos. Se não foi você que pediu, ignore este e-mail.`,
        html: `<div style="font-family:Georgia,serif;color:#3a2616"><p>Olá, <b>${username}</b>!</p><p>Seu código para criar uma nova senha é:</p><p style="font-size:32px;letter-spacing:6px;font-weight:bold">${code}</p><p>Ele vale por 10 minutos. Se não foi você que pediu, ignore este e-mail.</p><p>🐜 Meu, Formigueiro</p></div>`,
      }),
    });
    if (!r.ok) return json({ error: "Não foi possível enviar o e-mail agora." }, 502);
    return json({ ok: true });
  }

  if (body.action === "reset") {
    const code = String(body.code ?? "").trim();
    const password = String(body.password ?? "");
    if (password.length < 6) return json({ error: "A nova senha precisa ter pelo menos 6 caracteres." }, 400);
    if (!profile) return json({ error: "Código inválido ou vencido." }, 400);
    const { data: row } = await admin.from("reset_codes").select("*").eq("user_id", profile.user_id).maybeSingle();
    if (!row || Date.parse(row.expires_at) < Date.now() || row.attempts >= 5) {
      if (row) await admin.from("reset_codes").delete().eq("user_id", profile.user_id);
      return json({ error: "Código inválido ou vencido. Peça um novo." }, 400);
    }
    if ((await sha256(profile.user_id + ":" + code)) !== row.code_hash) {
      await admin.from("reset_codes").update({ attempts: row.attempts + 1 }).eq("user_id", profile.user_id);
      return json({ error: "Código incorreto." }, 400);
    }
    const { error } = await admin.auth.admin.updateUserById(profile.user_id, { password });
    if (error) return json({ error: "Não foi possível trocar a senha." }, 500);
    await admin.from("reset_codes").delete().eq("user_id", profile.user_id);
    return json({ ok: true });
  }

  return json({ error: "Ação desconhecida." }, 400);
});
