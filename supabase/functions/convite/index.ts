// Meu, Formigueiro: convites para visitar um formigueiro (cópia somente leitura).
// POST { action: "criar", data, validade }  -> { id, exp }   validade: "24h", "7d" ou "sem"
// POST { action: "abrir", id }              -> { data, exp } ou 404 quando venceu ou não existe
// POST { action: "abrir", id, nova: true }   -> igual, e conta um acesso
// POST { action: "curtir", id }             -> { ok }
// POST { action: "tempo", id, seg, primeira } -> { ok }   segundos vistos desde o último aviso
// POST { action: "painel", chave }          -> { links, total, dias }   só para quem tem a chave da colônia
// POST { action: "derrubar", id, chave }    -> { ok }   apaga a cópia; as somas da colônia ficam
// A chave da colônia fica no save do dono. Aqui só entra o resumo dela.
// O token de login é opcional: com ele, o convite fica ligado à conta e some junto com ela.
import { createClient } from "npm:@supabase/supabase-js@2";

const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(Deno.env.get("SUPABASE_URL")!, SERVICE, { auth: { persistSession: false } });
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-user-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "7200",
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
  let body: { action?: string; data?: string; validade?: string; id?: string; chave?: string; nova?: boolean; seg?: number; primeira?: boolean };
  try { body = await req.json(); } catch { return json({ error: "Pedido inválido." }, 400); }

  const id = String(body?.id ?? ""), idValido = /^[A-Za-z0-9]{10}$/.test(id);
  const chave = String(body?.chave ?? "");
  const colonia = /^[0-9a-f]{32}$/.test(chave) ? await resumo("colonia:" + chave) : null;
  const somar = (a: number, c: number, s: number, m: number) =>
    admin.rpc("convite_somar", { p_id: id, p_acessos: a, p_curtidas: c, p_segundos: s, p_medidas: m });
  const conta = async (): Promise<{ uid: string | null; erro?: Response }> => {
    const token = (req.headers.get("x-user-token") ?? "").trim();
    if (!token) return { uid: null };
    const { data: auth, error } = await admin.auth.getUser(token);
    if (error || !auth.user) return { uid: null, erro: json({ error: "Sua sessão expirou. Entre de novo." }, 401) };
    return { uid: auth.user.id };
  };

  if (body?.action === "abrir") {
    if (!idValido) return json({ error: "Convite inválido." }, 404);
    const { data: c, error } = await admin.from("convites").select("data, expires_at").eq("id", id).maybeSingle();
    if (error) return json({ error: "Não foi possível abrir o convite agora." }, 500);
    const exp = c?.expires_at ? Date.parse(c.expires_at) : null;
    if (!c || (exp !== null && exp <= Date.now())) return json({ error: "Convite vencido ou inválido." }, 404);
    if (body.nova === true) await somar(1, 0, 0, 0); // se a conta falhar, a visita abre do mesmo jeito
    return json({ data: c.data, exp });
  }

  if (body?.action === "curtir" || body?.action === "tempo") {
    if (!idValido) return json({ error: "Convite inválido." }, 404);
    const seg = Math.round(Number(body.seg));
    if (body.action === "tempo" && !(seg >= 1)) return json({ error: "Pedido inválido." }, 400);
    const { error } = body.action === "curtir" ? await somar(0, 1, 0, 0) : await somar(0, 0, Math.min(seg, 3600), body.primeira === true ? 1 : 0);
    return error ? json({ error: "Não deu certo agora. Tente de novo." }, 500) : json({ ok: true });
  }

  if (body?.action === "painel" || body?.action === "derrubar") {
    if (!colonia) return json({ error: "Pedido inválido." }, 400);
    if (body.action === "derrubar") {
      if (!idValido) return json({ error: "Convite inválido." }, 404);
      const { error } = await admin.from("convites").delete().eq("id", id).eq("colonia", colonia);
      return error ? json({ error: "Não deu para derrubar o link agora." }, 500) : json({ ok: true });
    }
    const { uid, erro } = await conta();
    if (erro) return erro;
    const { data, error } = await admin.rpc("convite_painel", { p_colonia: colonia, p_user: uid });
    return error ? json({ error: "Não deu para ver os links agora." }, 500) : json(data);
  }

  if (body?.action === "criar") {
    const data = String(body.data ?? ""), validade = String(body.validade ?? "");
    if (!Object.hasOwn(HORAS, validade)) return json({ error: "Escolha a duração do convite." }, 400);
    if (data.length > MAX) return json({ error: "Este formigueiro é grande demais para o convite." }, 413);
    if (!/^(G[A-Za-z0-9+/]+=*|J\{[\s\S]*\})$/.test(data)) return json({ error: "Pedido inválido." }, 400);

    const { uid, erro } = await conta();
    if (erro) return erro;
    // Limite diário por conta ou, sem conta, por conexão. O endereço nunca é guardado.
    const ip = req.headers.get("cf-connecting-ip") ?? (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
    const origem = uid ? null : await resumo(`${SERVICE}:${new Date().toISOString().slice(0, 10)}:${ip}`);
    const desde = new Date(Date.now() - 86_400_000).toISOString();
    const hoje = admin.from("convites").select("id", { count: "exact", head: true }).gte("created_at", desde);
    const { count, error: erroConta } = await (uid ? hoje.eq("user_id", uid) : hoje.eq("origem", origem!));
    if (erroConta) return json({ error: "Não foi possível criar o convite agora." }, 500);
    if ((count ?? 0) >= POR_DIA) return json({ error: "Você já criou muitos convites hoje. Tente amanhã." }, 429);

    await admin.from("convites").delete().lt("expires_at", new Date().toISOString()); // limpa os vencidos
    const horas = HORAS[validade], exp = horas === null ? null : Date.now() + horas * 3_600_000;
    const novo = novoId();
    const { error } = await admin.from("convites").insert({ id: novo, colonia, user_id: uid, origem, data, expires_at: exp === null ? null : new Date(exp).toISOString() });
    if (error) return json({ error: "Não foi possível criar o convite agora." }, 500);
    return json({ id: novo, exp });
  }
  return json({ error: "Ação desconhecida." }, 400);
});
