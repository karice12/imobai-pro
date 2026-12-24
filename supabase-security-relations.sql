-- Complemento da migração de equipes: impede mudanças diretas de identidade de membro
-- e referências de leads para outra operação.

revoke update on public.imobiliaria_membros from authenticated;
grant update (ativo) on public.imobiliaria_membros to authenticated;

create or replace function public.validate_lead_relations()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.imovel_id is not null and not exists (
    select 1 from public.imoveis where id = new.imovel_id and imobiliaria_id = new.imobiliaria_id
  ) then raise exception 'Imóvel não pertence à operação'; end if;
  if new.corretor_id is not null and not exists (
    select 1 from public.corretores where id = new.corretor_id and imobiliaria_id = new.imobiliaria_id
  ) then raise exception 'Corretor não pertence à operação'; end if;
  return new;
end;
$$;

create trigger validate_lead_relations before insert or update on public.leads
for each row execute function public.validate_lead_relations();
