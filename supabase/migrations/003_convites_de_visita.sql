-- Meu, Formigueiro: convites para visitar um formigueiro (cópia somente leitura)
-- Só a função "convite" (service role) lê e escreve aqui; o navegador nunca acessa a tabela.
create table if not exists public.convites (
  id text primary key check (id ~ '^[A-Za-z0-9]{10}$'),
  user_id uuid references auth.users(id) on delete cascade,   -- vazio quando quem convida joga sem conta
  origem text,                                                -- resumo diário e irreversível da conexão, só para limitar excessos
  data text not null check (length(data) <= 300000),          -- cópia comprimida (gzip + base64)
  expires_at timestamptz,                                     -- vazio = sem validade
  created_at timestamptz not null default now()
);
create index if not exists convites_user_idx on public.convites (user_id, created_at);
create index if not exists convites_origem_idx on public.convites (origem, created_at);
create index if not exists convites_validade_idx on public.convites (expires_at) where expires_at is not null;

alter table public.convites enable row level security;
revoke all on public.convites from anon, authenticated;
