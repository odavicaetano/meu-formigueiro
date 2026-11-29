// Criptografia do e-mail de recuperação (AES-GCM). A chave é derivada da service role key,
// que só existe no servidor; no banco fica apenas "enc:<iv>:<dados>".
// (Copiado em cada função para que possam ser publicadas separadamente.)
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
let keyP: Promise<CryptoKey> | null = null;
function emailKey() {
  keyP ??= crypto.subtle.digest("SHA-256", new TextEncoder().encode("mf-email-v1:" + SERVICE))
    .then((raw) => crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]));
  return keyP;
}
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export async function encryptEmail(email: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await emailKey(), new TextEncoder().encode(email)));
  return `enc:${b64(iv)}:${b64(ct)}`;
}
export async function decryptEmail(v: string | null) {
  if (!v) return null;
  if (!v.startsWith("enc:")) return v; // legado (texto puro)
  const [, iv, ct] = v.split(":");
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, await emailKey(), unb64(ct));
  return new TextDecoder().decode(pt);
}
