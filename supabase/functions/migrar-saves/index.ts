// Meu, Formigueiro: acerto único dos saves antigos da nuvem (tesouros e dias do diário).
// POST { gravar: false } -> só mostra o que mudaria. POST { gravar: true } -> copia o original e grava.
// Exige o cabeçalho x-tarefa com a chave de uso administrativo, que vence sozinha (tabela tarefas_admin).
// A regra é o mesmo js/migracao.js do jogo. A data do progresso (updated_at) não muda.
import { createClient } from "npm:@supabase/supabase-js@2";
import MIGRACAO from "./migracao.js";
import ITENS from "./itens.js";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

async function abrir(t: string) {
  if (t[0] === "J") return t.slice(1);
  const bytes = Uint8Array.from(atob(t.slice(1)), (c) => c.charCodeAt(0));
  return await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
}
async function fechar(s: string) {
  const b = new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
  let bin = "";
  for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return "G" + btoa(bin);
}
async function autorizado(chave: string) {
  if (chave.length < 32) return false;
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(chave));
  const hex = Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, "0")).join("");
  const { data } = await admin.from("tarefas_admin").select("resumo").eq("nome", "migrar-saves").gt("expira", new Date().toISOString()).maybeSingle();
  return data?.resumo === hex;
}
// deno-lint-ignore no-explicit-any
const retrato = (c: any) => {
  const dias = (c.diario ?? []).map((r: number[]) => r[0]), n = new Map<number, number>();
  for (const d of dias) n.set(d, (n.get(d) ?? 0) + 1);
  return { tesouros: (c.colecao ?? []).length, notas: dias.length, maisNoMesmoDia: Math.max(0, ...n.values()),
    primeiroDia: dias.length ? Math.min(...dias) : 0,
    // Só os títulos das anotações, que são textos do próprio jogo.
    cheios: [...n].filter(([, q]) => q >= 4).map(([d, q]) => [d, q, (c.diario as unknown[][]).filter((r) => r[0] === d).map((r) => r[1] + ":" + r[3])]) };
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);
  if (!await autorizado(req.headers.get("x-tarefa") ?? "")) return json({ error: "Não autorizado." }, 403);
  const { gravar } = await req.json().catch(() => ({ gravar: false }));
  const { data: linhas, error } = await admin.from("saves").select("user_id, slot, data, updated_at");
  if (error) return json({ error: error.message }, 500);
  const saida = [];
  for (const l of linhas ?? []) {
    try {
      const save = JSON.parse(await abrir(l.data)), antes = retrato(save.colony), resto = JSON.stringify({ ...save, colony: 0 });
      const estado = MIGRACAO.aplicarNoSave(save, ITENS);
      const r = { dia: Math.floor(save.colony.time / 180) + 1, estado, antes, depois: retrato(save.colony), gravado: false };
      saida.push(r);
      if (estado !== "feito" || gravar !== true) continue;
      const novo = await fechar(JSON.stringify(save));
      const volta = JSON.parse(await abrir(novo));
      if (novo.length > 300000 || JSON.stringify({ ...volta, colony: 0 }) !== resto) { r.estado = "não coube ou não conferiu"; continue; }
      const { error: e1 } = await admin.from("saves_antes_v2").upsert({ user_id: l.user_id, slot: l.slot, data: l.data, updated_at: l.updated_at }, { onConflict: "user_id,slot", ignoreDuplicates: true });
      if (e1) { r.estado = "sem cópia: " + e1.message; continue; }
      // Se o jogador salvou neste meio tempo, nada é gravado: o próprio jogo faz o acerto depois.
      const { data: ok, error: e2 } = await admin.from("saves").update({ data: novo }).eq("user_id", l.user_id).eq("slot", l.slot).eq("updated_at", l.updated_at).select("slot");
      r.gravado = !e2 && ok?.length === 1;
      if (e2) r.estado = e2.message;
    } catch (e) { saida.push({ estado: "erro", motivo: String(e) }); }
  }
  return json({ saves: saida });
});
