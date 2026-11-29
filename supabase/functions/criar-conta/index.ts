// Meu, Formigueiro — cria conta só com usuário e senha (sem confirmação de e-mail).
// POST { username, password, recovery_email? } -> { ok: true }; depois o jogo faz login normal.
// O e-mail de recuperação é guardado criptografado no perfil (nunca nos metadados de login).
import { createClient } from "npm:@supabase/supabase-js@2";
import { encryptEmail } from "./cripto.ts";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const DOMAIN = "jogadores.meuformigueiro.app"; // e-mail interno, nunca recebe mensagens

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);
  let body: { username?: string; password?: string; recovery_email?: string };
  try { body = await req.json(); } catch { return json({ error: "Pedido inválido." }, 400); }

  const username = String(body.username ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const email = String(body.recovery_email ?? "").trim();
  if (!/^[a-z0-9_.-]{3,20}$/.test(username)) return json({ error: "Use de 3 a 20 letras minúsculas, números, ponto, hífen ou _ (sem espaços)." }, 400);
  if (password.length < 6 || password.length > 72) return json({ error: "A senha precisa ter de 6 a 72 caracteres." }, 400);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Esse e-mail não parece válido." }, 400);

  const { data: taken } = await admin.from("profiles").select("user_id").eq("username", username).maybeSingle();
  if (taken) return json({ error: "Esse nome de usuário já existe. Escolha outro." }, 409);

  const { data, error } = await admin.auth.admin.createUser({
    email: `${username}@${DOMAIN}`,
    password,
    email_confirm: true,
    user_metadata: { username },
  });
  if (error || !data.user) {
    if (error && /already/i.test(error.message)) return json({ error: "Esse nome de usuário já existe. Escolha outro." }, 409);
    return json({ error: "Não foi possível criar a conta agora." }, 500);
  }
  if (email) await admin.from("profiles").update({ recovery_email: await encryptEmail(email) }).eq("user_id", data.user.id);
  return json({ ok: true });
});
