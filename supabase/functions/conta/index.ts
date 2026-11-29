// Meu, Formigueiro — ações da conta do próprio jogador (exige o token de login).
// POST { action: "email" }                -> { masked } e-mail de recuperação mascarado (ou null)
// POST { action: "set-email", email }     -> grava o e-mail criptografado ("" remove)
// POST { action: "delete", confirm }      -> apaga a conta e todos os formigueiros (confirm = usuário)
import { createClient } from "npm:@supabase/supabase-js@2";
import { decryptEmail, encryptEmail } from "./cripto.ts";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-user-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

function mask(email: string) {
  const [u, d] = email.split("@");
  return (u.length <= 2 ? u[0] + "•" : u.slice(0, 2) + "•••") + "@" + d;
}

// criptografa e-mails antigos que ainda estejam em texto puro
let migrated = false;
async function migratePlain() {
  if (migrated) return; migrated = true;
  const { data } = await admin.from("profiles").select("user_id, recovery_email").not("recovery_email", "is", null).not("recovery_email", "like", "enc:%");
  for (const row of data ?? []) {
    await admin.from("profiles").update({ recovery_email: await encryptEmail(row.recovery_email) }).eq("user_id", row.user_id);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);
  await migratePlain();

  const token = (req.headers.get("x-user-token") ?? "").trim();
  if (!token) return json({ error: "Entre na sua conta primeiro." }, 401);
  const { data: auth, error: authErr } = await admin.auth.getUser(token);
  if (authErr || !auth.user) return json({ error: "Sua sessão expirou. Entre de novo." }, 401);
  const uid = auth.user.id;

  let body: { action?: string; email?: string; confirm?: string };
  try { body = await req.json(); } catch { return json({ error: "Pedido inválido." }, 400); }
  const { data: profile } = await admin.from("profiles").select("username, recovery_email").eq("user_id", uid).maybeSingle();
  if (!profile) return json({ error: "Conta não encontrada." }, 404);

  if (body.action === "email") {
    const email = await decryptEmail(profile.recovery_email);
    return json({ masked: email ? mask(email) : null });
  }
  if (body.action === "set-email") {
    const email = String(body.email ?? "").trim();
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Esse e-mail não parece válido." }, 400);
    await admin.from("profiles").update({ recovery_email: email ? await encryptEmail(email) : null }).eq("user_id", uid);
    return json({ ok: true, masked: email ? mask(email) : null });
  }
  if (body.action === "delete") {
    if (String(body.confirm ?? "").trim().toLowerCase() !== profile.username) return json({ error: "Digite seu usuário exatamente para confirmar." }, 400);
    const { error } = await admin.auth.admin.deleteUser(uid); // apaga perfil e saves em cascata
    if (error) return json({ error: "Não foi possível excluir a conta agora." }, 500);
    return json({ ok: true });
  }
  return json({ error: "Ação desconhecida." }, 400);
});
