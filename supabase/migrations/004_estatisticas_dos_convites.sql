-- Meu, Formigueiro: acessos, curtidas e tempo de visita dos convites
-- Nada identifica o visitante: só somas. O navegador nunca acessa as tabelas.
alter table public.convites
  add column if not exists colonia text check (colonia ~ '^[0-9a-f]{64}$'),   -- resumo da chave que só o dono tem no save
  add column if not exists acessos integer not null default 0,
  add column if not exists curtidas integer not null default 0;
create index if not exists convites_colonia_idx on public.convites (colonia, created_at) where colonia is not null;

-- Somas por dia da colônia. Continuam aqui quando o link vence ou é derrubado.
create table if not exists public.convites_dias (
  colonia text not null check (colonia ~ '^[0-9a-f]{64}$'),
  dia date not null,
  user_id uuid references auth.users(id) on delete cascade,
  acessos integer not null default 0,
  curtidas integer not null default 0,
  segundos bigint not null default 0,
  medidas integer not null default 0,      -- visitas que informaram o tempo
  primary key (colonia, dia)
);
create index if not exists convites_dias_user_idx on public.convites_dias (user_id);
alter table public.convites_dias enable row level security;
revoke all on public.convites_dias from anon, authenticated;

-- Soma em um passo só, para visitas ao mesmo tempo não se perderem.
create or replace function public.convite_somar(p_id text, p_acessos int, p_curtidas int, p_segundos int, p_medidas int)
returns void language plpgsql security invoker set search_path to '' as $$
declare c record;
begin
  update public.convites set acessos = acessos + p_acessos, curtidas = curtidas + p_curtidas
   where id = p_id and (expires_at is null or expires_at > now())
  returning colonia, user_id into c;
  if not found or c.colonia is null then return; end if;
  insert into public.convites_dias as d (colonia, dia, user_id, acessos, curtidas, segundos, medidas)
  values (c.colonia, (now() at time zone 'America/Sao_Paulo')::date, c.user_id, p_acessos, p_curtidas, p_segundos, p_medidas)
  on conflict (colonia, dia) do update set
    acessos = d.acessos + excluded.acessos, curtidas = d.curtidas + excluded.curtidas,
    segundos = d.segundos + excluded.segundos, medidas = d.medidas + excluded.medidas,
    user_id = coalesce(d.user_id, excluded.user_id);
end $$;

-- Links ativos, totais e últimos 7 dias. Links antigos da conta, criados antes das chaves, entram na colônia que abrir o painel.
create or replace function public.convite_painel(p_colonia text, p_user uuid)
returns jsonb language plpgsql security invoker set search_path to '' as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; a int; k int;
begin
  if p_user is not null then
    with antigos as (
      update public.convites set colonia = p_colonia where user_id = p_user and colonia is null returning acessos, curtidas)
    select coalesce(sum(acessos), 0), coalesce(sum(curtidas), 0) into a, k from antigos;
    if a > 0 or k > 0 then
      insert into public.convites_dias as d (colonia, dia, user_id, acessos, curtidas) values (p_colonia, hoje, p_user, a, k)
      on conflict (colonia, dia) do update set acessos = d.acessos + excluded.acessos, curtidas = d.curtidas + excluded.curtidas;
    end if;
  end if;
  return jsonb_build_object(
    'links', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'exp', l.expires_at, 'criado', l.created_at, 'acessos', l.acessos, 'curtidas', l.curtidas) order by l.created_at desc), '[]')
      from public.convites l where l.colonia = p_colonia and (l.expires_at is null or l.expires_at > now())),
    'total', (select jsonb_build_object('acessos', coalesce(sum(acessos), 0), 'curtidas', coalesce(sum(curtidas), 0),
        'media', case when sum(medidas) > 0 then round(sum(segundos)::numeric / sum(medidas)) end)
      from public.convites_dias where colonia = p_colonia),
    'dias', (select jsonb_agg(jsonb_build_object('dia', g.dia::date, 'acessos', coalesce(d.acessos, 0), 'curtidas', coalesce(d.curtidas, 0)) order by g.dia)
      from generate_series(hoje - 6, hoje, interval '1 day') g(dia)
      left join public.convites_dias d on d.colonia = p_colonia and d.dia = g.dia::date));
end $$;

revoke all on function public.convite_somar(text, int, int, int, int) from public, anon, authenticated;
revoke all on function public.convite_painel(text, uuid) from public, anon, authenticated;
grant execute on function public.convite_somar(text, int, int, int, int) to service_role;
grant execute on function public.convite_painel(text, uuid) to service_role;
