-- Meu, Formigueiro — contas (usuário + senha) e saves na nuvem
-- O login usa um e-mail interno "<usuario>@jogadores.meuformigueiro.app" que nunca recebe mensagens.
-- O e-mail real (opcional) fica em profiles.recovery_email e só serve para recuperar a senha.

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_.-]{3,20}$'),
  recovery_email text check (recovery_email is null or recovery_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at timestamptz not null default now()
);

create table if not exists public.saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data text not null check (length(data) <= 300000),   -- save comprimido (gzip + base64), normalmente poucos KB
  game_day int,
  ants int,
  updated_at timestamptz not null default now()
);

-- códigos de recuperação: só o servidor (service role) lê e escreve
create table if not exists public.reset_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  sent_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.saves enable row level security;
alter table public.reset_codes enable row level security;

-- cada jogador só vê e altera os próprios dados
create policy "perfil: ler o próprio" on public.profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy "perfil: alterar o próprio" on public.profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "save: ler o próprio" on public.saves for select to authenticated using ((select auth.uid()) = user_id);
create policy "save: criar o próprio" on public.saves for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "save: alterar o próprio" on public.saves for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- permissões mínimas: visitante sem conta não acessa nada; o nome de usuário não pode ser trocado
revoke all on public.profiles, public.saves, public.reset_codes from anon;
revoke all on public.reset_codes from authenticated;
revoke insert, update, delete on public.profiles from authenticated;
grant update (recovery_email) on public.profiles to authenticated;
revoke delete on public.saves from authenticated;

-- cria o perfil automaticamente no cadastro
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, username, recovery_email)
  values (
    new.id,
    lower(new.raw_user_meta_data ->> 'username'),
    nullif(trim(new.raw_user_meta_data ->> 'recovery_email'), '')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

revoke execute on function public.handle_new_user() from public, anon, authenticated;
