-- Meu, Formigueiro — 3 espaços de formigueiro por conta, e-mail de recuperação só pelo servidor

-- até 3 formigueiros por jogador, cada um com nome
alter table public.saves add column if not exists slot smallint not null default 1;
alter table public.saves add column if not exists name text not null default 'Meu formigueiro';
alter table public.saves drop constraint if exists saves_slot_check;
alter table public.saves add constraint saves_slot_check check (slot between 1 and 3);
alter table public.saves drop constraint if exists saves_name_check;
alter table public.saves add constraint saves_name_check check (char_length(name) between 1 and 24);
alter table public.saves drop constraint if exists saves_pkey;
alter table public.saves add primary key (user_id, slot);

grant delete on public.saves to authenticated;
drop policy if exists "save: apagar o próprio" on public.saves;
create policy "save: apagar o próprio" on public.saves for delete to authenticated using ((select auth.uid()) = user_id);

-- o perfil (com o e-mail de recuperação criptografado) só é lido/alterado pelas funções do servidor
revoke all on public.profiles from authenticated;

-- o cadastro não copia mais e-mail nenhum para o perfil; o servidor grava a versão criptografada
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, username)
  values (new.id, lower(new.raw_user_meta_data ->> 'username'));
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- remove e-mails que tenham ficado nos metadados de login
update auth.users set raw_user_meta_data = raw_user_meta_data - 'recovery_email'
where raw_user_meta_data ? 'recovery_email';

-- o e-mail criptografado é mais longo que um e-mail comum
alter table public.profiles drop constraint if exists profiles_recovery_email_check;
