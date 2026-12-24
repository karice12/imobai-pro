-- Protege o roteamento Evolution -> n8n por imobiliária.
-- Execute após revisar os nomes de instância legados. Eles continuam armazenados,
-- mas qualquer novo vínculo deve usar o identificador derivado do UUID da empresa.

create or replace function public.validate_imobiliaria_instance()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.whatsapp_instancia is not null
     and new.whatsapp_instancia <> ('imobai-' || replace(new.id::text, '-', '')) then
    raise exception 'Instância WhatsApp inválida para esta imobiliária'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists validate_imobiliaria_instance on public.imobiliarias;
create trigger validate_imobiliaria_instance
before insert or update of whatsapp_instancia on public.imobiliarias
for each row execute function public.validate_imobiliaria_instance();

-- Um nome de instância não pode apontar para duas empresas.
create unique index if not exists imobiliarias_whatsapp_instancia_unique
on public.imobiliarias (whatsapp_instancia)
where whatsapp_instancia is not null;
