-- Cópia dos saves antes do acerto retroativo (migracaoRetroativaV2) e chave de uso único da tarefa.
-- Só o servidor enxerga estas tabelas. A cópia some junto com a conta.
create table if not exists public.saves_antes_v2 (
  user_id uuid not null references auth.users(id) on delete cascade,
  slot smallint not null,
  data text not null,
  updated_at timestamptz not null,
  copiado_em timestamptz not null default now(),
  primary key (user_id, slot)
);
create table if not exists public.tarefas_admin (
  nome text primary key,
  resumo text not null,
  expira timestamptz not null
);
alter table public.saves_antes_v2 enable row level security;
alter table public.tarefas_admin enable row level security;
revoke all on public.saves_antes_v2, public.tarefas_admin from public, anon, authenticated;
grant all on public.saves_antes_v2, public.tarefas_admin to service_role;
