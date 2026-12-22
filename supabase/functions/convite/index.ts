// Meu, Formigueiro: convites para visitar um formigueiro (cópia somente leitura).
// POST { action: "criar", data, validade }  -> { id, exp }   validade: "24h", "7d" ou "sem"
// POST { action: "abrir", id }              -> { data, exp } ou 404 quando venceu ou não existe
// O token de login é opcional: com ele, o convite fica ligado à conta e some junto com ela.
import { createClient } from "npm:@supabase/supabase-js@2";

const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(Deno.env.get("SUPABASE_URL")!, SERVICE, { auth: { persistSession: false } });
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-user-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });

const HORAS: Record<string, number | null> = { "24h": 24, "7d": 24 * 7, "sem": null };
const MAX = 300_000, POR_DIA = 20;
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

function novoId() {
  let id = "";
  while (id.length < 10) {
    for (const b of crypto.getRandomValues(new Uint8Array(16))) {
      if (b < 224 && id.length < 10) id += LETRAS[b % LETRAS.length]; // 224 = 4 x 56, sem desequilíbrio
    }
  }
  return id;
}
async function resumo(texto: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);
  if (Number(req.headers.get("content-length") ?? 0) > MAX + 1000) return json({ error: "Este formigueiro é grande demais para o convite." }, 413);
  let body: { action?: string; data?: string; validade?: string; id?: string };
  try { body = await req.json(); } catch { return json({ error: "Pedido inválido." }, 400); }

  if (body?.action === "abrir") {
    const id = String(body.id ?? "");
    if (!/^[A-Za-z0-9]{10}$/.test(id)) return json({ error: "Convite inválido." }, 404);
    const { data: c, error } = await admin.from("convites").select("data, expires_at").eq("id", id).maybeSingle();
    if (error) return json({ error: "Não foi possível abrir o convite agora." }, 500);
    const exp = c?.expires_at ? Date.parse(c.expires_at) : null;
    if (!c || (exp !== null && exp <= Date.now())) return json({ error: "Convite vencido ou inválido." }, 404);
    return json({ data: c.data, exp });
  }

  if (body?.action === "criar") {
    const data = String(body.data ?? ""), validade = String(body.validade ?? "");
    if (!Object.hasOwn(HORAS, validade)) return json({ error: "Escolha a duração do convite." }, 400);
    if (data.length > MAX) return json({ error: "Este formigueiro é grande demais para o convite." }, 413);
    if (!/^(G[A-Za-z0-9+/]+=*|J\{[\s\S]*\})$/.test(data)) return json({ error: "Pedido inválido." }, 400);

    let uid: string | null = null;
    const token = (req.headers.get("x-user-token") ?? "").trim();
    if (token) {
      const { data: auth, error } = await admin.auth.getUser(token);
      if (error || !auth.user) return json({ error: "Sua sessão expirou. Entre de novo." }, 401);
      uid = auth.user.id;
    }
    // Limite diário por conta ou, sem conta, por conexão. O endereço nunca é guardado.
    const ip = req.headers.get("cf-connecting-ip") ?? (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
    const origem = uid ? null : await resumo(`${SERVICE}:${new Date().toISOString().slice(0, 10)}:${ip}`);
    const desde = new Date(Date.now() - 86_400_000).toISOString();
    const conta = admin.from("convites").select("id", { count: "exact", head: true }).gte("created_at", desde);
    const { count, error: erroConta } = await (uid ? conta.eq("user_id", uid) : conta.eq("origem", origem!));
    if (erroConta) return json({ error: "Não foi possível criar o convite agora." }, 500);
    if ((count ?? 0) >= POR_DIA) return json({ error: "Você já criou muitos convites hoje. Tente amanhã." }, 429);

    await admin.from("convites").delete().lt("expires_at", new Date().toISOString()); // limpa os vencidos
    const horas = HORAS[validade], exp = horas === null ? null : Date.now() + horas * 3_600_000;
    const id = novoId();
    const { error } = await admin.from("convites").insert({ id, user_id: uid, origem, data, expires_at: exp === null ? null : new Date(exp).toISOString() });
    if (error) return json({ error: "Não foi possível criar o convite agora." }, 500);
    return json({ id, exp });
  }
  return json({ error: "Ação desconhecida." }, 400);
});
