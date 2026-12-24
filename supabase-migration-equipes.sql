-- Executar no projeto ImobAI após revisar em ambiente de teste.
-- Modelo: uma conta (imobiliária ou autônomo) por usuário; equipe por associação.

alter table public.imobiliarias add column if not exists tipo_conta text not null default 'imobiliaria';
alter table public.imobiliarias add constraint imobiliarias_tipo_conta_check
  check (tipo_conta in ('imobiliaria', 'autonomo'));

-- Convites criam contas de funcionário sem uma operação própria automática.
-- Metadados do usuário só escolhem o tipo da conta criada para ele mesmo.
create or replace function public.create_imobiliaria_for_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.raw_user_meta_data ->> 'account_kind' = 'employee' then return new; end if;
  insert into public.imobiliarias(owner_id, nome, tipo_conta)
  values(new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'nome_imobiliaria'), ''), 'Minha imobiliária'),
    case when new.raw_user_meta_data ->> 'account_kind' = 'autonomo' then 'autonomo' else 'imobiliaria' end)
  on conflict (owner_id) do nothing;
  return new;
end;
$$;

alter table public.corretores add column if not exists user_id uuid references auth.users(id) on delete set null;
create unique index if not exists corretores_user_id_unique on public.corretores(user_id)
  where user_id is not null;

create table if not exists public.imobiliaria_membros (
  id uuid primary key default gen_random_uuid(),
  imobiliaria_id uuid not null references public.imobiliarias(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  papel text not null check (papel in ('gestor', 'corretor')),
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  unique(imobiliaria_id, user_id)
);

create table if not exists public.imobiliaria_convites (
  id uuid primary key default gen_random_uuid(),
  imobiliaria_id uuid not null references public.imobiliarias(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  papel text not null check (papel in ('gestor', 'corretor')),
  corretor_id uuid references public.corretores(id) on delete set null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  check (email = lower(btrim(email)))
);

create index if not exists imobiliaria_membros_company_idx on public.imobiliaria_membros(imobiliaria_id, ativo);
create index if not exists imobiliaria_convites_company_idx on public.imobiliaria_convites(imobiliaria_id, created_at desc);

-- O proprietário é sempre determinado pelo banco, nunca pelo cliente.
create or replace function public.set_team_owner()
returns trigger language plpgsql set search_path = '' as $$
declare actual_owner uuid;
begin
  select owner_id into actual_owner from public.imobiliarias where id = new.imobiliaria_id;
  if actual_owner is null then raise exception 'Imobiliária inexistente'; end if;
  new.owner_id := actual_owner;
  if tg_table_name = 'imobiliaria_membros' and new.user_id = actual_owner then
    raise exception 'O proprietário não pode ser membro da própria conta';
  end if;
  if tg_table_name = 'imobiliaria_convites' and new.corretor_id is not null and
     not exists(select 1 from public.corretores where id = new.corretor_id and imobiliaria_id = new.imobiliaria_id) then
    raise exception 'Corretor não pertence à imobiliária';
  end if;
  return new;
end;
$$;
create trigger set_team_owner before insert or update on public.imobiliaria_membros
  for each row execute function public.set_team_owner();
create trigger set_invite_owner before insert or update on public.imobiliaria_convites
  for each row execute function public.set_team_owner();

alter table public.imobiliaria_membros enable row level security;
alter table public.imobiliaria_convites enable row level security;
revoke all on public.imobiliaria_membros, public.imobiliaria_convites from anon, authenticated;
grant select, update, delete on public.imobiliaria_membros to authenticated;
grant select, delete on public.imobiliaria_convites to authenticated;

create policy "membros visiveis ao titular e ao proprio usuario" on public.imobiliaria_membros
  for select to authenticated
  using (owner_id = (select auth.uid()) or user_id = (select auth.uid()));
create policy "titular atualiza membros" on public.imobiliaria_membros
  for update to authenticated using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "titular remove membros" on public.imobiliaria_membros
  for delete to authenticated using (owner_id = (select auth.uid()));
create policy "titular le convites" on public.imobiliaria_convites
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "titular remove convites" on public.imobiliaria_convites
  for delete to authenticated using (owner_id = (select auth.uid()));

-- Políticas adicionais; as regras atuais do proprietário continuam em vigor.
create policy "membro ativo le sua imobiliaria" on public.imobiliarias
  for select to authenticated using (exists (
    select 1 from public.imobiliaria_membros m
    where m.imobiliaria_id = imobiliarias.id and m.user_id = (select auth.uid()) and m.ativo
  ));
create policy "equipe le catalogo" on public.imoveis
  for select to authenticated using (exists (
    select 1 from public.imobiliaria_membros m
    where m.imobiliaria_id = imoveis.imobiliaria_id and m.user_id = (select auth.uid()) and m.ativo
  ));
create policy "gestor altera catalogo" on public.imoveis
  for all to authenticated using (exists (
    select 1 from public.imobiliaria_membros m
    where m.imobiliaria_id = imoveis.imobiliaria_id and m.user_id = (select auth.uid()) and m.ativo and m.papel = 'gestor'
  )) with check (exists (
    select 1 from public.imobiliaria_membros m
    where m.imobiliaria_id = imoveis.imobiliaria_id and m.user_id = (select auth.uid()) and m.ativo and m.papel = 'gestor'
  ));
create policy "gestor le corretores" on public.corretores
  for select to authenticated using (exists (
    select 1 from public.imobiliaria_membros m
    where m.imobiliaria_id = corretores.imobiliaria_id and m.user_id = (select auth.uid()) and m.ativo and m.papel = 'gestor'
  ));
create policy "corretor le seu perfil" on public.corretores
  for select to authenticated using (user_id = (select auth.uid()) and exists (
    select 1 from public.imobiliaria_membros m
    where m.imobiliaria_id = corretores.imobiliaria_id and m.user_id = (select auth.uid()) and m.ativo
  ));
create policy "gestor altera corretores" on public.corretores
  for all to authenticated using (exists (
    select 1 from public.imobiliaria_membros m
    where m.imobiliaria_id = corretores.imobiliaria_id and m.user_id = (select auth.uid()) and m.ativo and m.papel = 'gestor'
  )) with check (exists (
    select 1 from public.imobiliaria_membros m
    where m.imobiliaria_id = corretores.imobiliaria_id and m.user_id = (select auth.uid()) and m.ativo and m.papel = 'gestor'
  ));
create policy "gestor le leads" on public.leads
  for select to authenticated using (exists (
    select 1 from public.imobiliaria_membros m
    where m.imobiliaria_id = leads.imobiliaria_id and m.user_id = (select auth.uid()) and m.ativo and m.papel = 'gestor'
  ));
create policy "corretor le leads atribuidos" on public.leads
  for select to authenticated using (exists (
    select 1 from public.corretores c join public.imobiliaria_membros m
      on m.imobiliaria_id = c.imobiliaria_id and m.user_id = c.user_id
    where c.id = leads.corretor_id and c.imobiliaria_id = leads.imobiliaria_id
      and c.user_id = (select auth.uid()) and m.ativo and m.papel = 'corretor'
  ));
create policy "gestor altera leads" on public.leads
  for all to authenticated using (exists (
    select 1 from public.imobiliaria_membros m
    where m.imobiliaria_id = leads.imobiliaria_id and m.user_id = (select auth.uid()) and m.ativo and m.papel = 'gestor'
  )) with check (exists (
    select 1 from public.imobiliaria_membros m
    where m.imobiliaria_id = leads.imobiliaria_id and m.user_id = (select auth.uid()) and m.ativo and m.papel = 'gestor'
  ));
create policy "gestor le conversas" on public.imobai_conversas
  for select to authenticated using (exists (
    select 1 from public.imobiliaria_membros m
    where m.imobiliaria_id = imobai_conversas.imobiliaria_id and m.user_id = (select auth.uid()) and m.ativo and m.papel = 'gestor'
  ));

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.issue_team_invite(p_imobiliaria_id uuid, p_email text, p_papel text, p_corretor_id uuid default null)
returns text language plpgsql security definer set search_path = '' as $$
declare raw_token text;
begin
  if (select auth.uid()) is null or not exists (
    select 1 from public.imobiliarias where id = p_imobiliaria_id and owner_id = (select auth.uid()) and tipo_conta = 'imobiliaria'
  ) then raise exception 'Apenas o proprietário da imobiliária pode convidar'; end if;
  if p_papel not in ('gestor', 'corretor') then raise exception 'Papel inválido'; end if;
  if p_email is null or length(btrim(p_email)) < 5 or length(p_email) > 320 then raise exception 'E-mail inválido'; end if;
  if p_corretor_id is not null and (p_papel <> 'corretor' or not exists (
    select 1 from public.corretores where id = p_corretor_id and imobiliaria_id = p_imobiliaria_id
  )) then raise exception 'Corretor inválido'; end if;
  raw_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into public.imobiliaria_convites(imobiliaria_id, owner_id, email, papel, corretor_id, token_hash, expires_at)
  values(p_imobiliaria_id, (select auth.uid()), lower(btrim(p_email)), p_papel, p_corretor_id,
    encode(sha256(convert_to(raw_token, 'UTF8')), 'hex'), now() + interval '48 hours');
  return raw_token;
end;
$$;

create or replace function private.accept_team_invite(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare invite public.imobiliaria_convites%rowtype; account_email text; confirmed_at timestamptz;
begin
  if (select auth.uid()) is null or p_token is null or length(p_token) <> 64 or p_token !~ '^[0-9a-f]+$' then
    raise exception 'Convite inválido';
  end if;
  select lower(email), email_confirmed_at into account_email, confirmed_at from auth.users where id = (select auth.uid());
  if confirmed_at is null then raise exception 'Confirme seu e-mail antes de aceitar o convite'; end if;
  select * into invite from public.imobiliaria_convites
    where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
      and accepted_at is null and expires_at > now() for update;
  if invite.id is null or invite.email <> account_email then raise exception 'Convite inválido ou expirado'; end if;
  if exists(select 1 from public.imobiliarias where owner_id = (select auth.uid())) then
    raise exception 'Esta conta já possui uma operação própria';
  end if;
  insert into public.imobiliaria_membros(imobiliaria_id, owner_id, user_id, papel)
    values(invite.imobiliaria_id, invite.owner_id, (select auth.uid()), invite.papel);
  if invite.corretor_id is not null then
    update public.corretores set user_id = (select auth.uid())
      where id = invite.corretor_id and imobiliaria_id = invite.imobiliaria_id and user_id is null;
    if not found then raise exception 'O perfil do corretor já está vinculado'; end if;
  end if;
  update public.imobiliaria_convites set accepted_at = now() where id = invite.id;
  return invite.imobiliaria_id;
end;
$$;

revoke all on function private.issue_team_invite(uuid, text, text, uuid) from public, anon;
revoke all on function private.accept_team_invite(text) from public, anon;
grant execute on function private.issue_team_invite(uuid, text, text, uuid) to authenticated;
grant execute on function private.accept_team_invite(text) to authenticated;

create or replace function public.issue_team_invite(p_imobiliaria_id uuid, p_email text, p_papel text, p_corretor_id uuid default null)
returns text language sql security invoker set search_path = '' as $$
  select private.issue_team_invite(p_imobiliaria_id, p_email, p_papel, p_corretor_id);
$$;
create or replace function public.accept_team_invite(p_token text)
returns uuid language sql security invoker set search_path = '' as $$
  select private.accept_team_invite(p_token);
$$;
revoke all on function public.issue_team_invite(uuid, text, text, uuid) from public, anon;
revoke all on function public.accept_team_invite(text) from public, anon;
grant execute on function public.issue_team_invite(uuid, text, text, uuid) to authenticated;
grant execute on function public.accept_team_invite(text) to authenticated;
