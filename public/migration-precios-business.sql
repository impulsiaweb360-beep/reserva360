-- =================================================================================
-- MIGRACIÓN: nuevas tarifas (Business 29,99 €/mes · profesionales ilimitados)
-- =================================================================================
-- Ejecutar en Supabase → SQL Editor. Idempotente: se puede ejecutar varias veces.
-- No borra datos. Solo actualiza la tabla de planes y el límite de profesionales.
-- =================================================================================

-- 1) Precio y funciones del plan Business
update public.plans
   set price = 29.99,
       features = '["Todo lo del plan Pro","Profesionales ilimitados","Gestión de varios trabajadores","Agenda independiente por profesional","Asignación de reservas","Pagos online y depósitos","Informes avanzados","Personalización del perfil"]'
 where id = 'plan_business';

-- 2) Límite de profesionales por plan: Free 1, Pro 3, Business ilimitado
create or replace function public.enforce_employee_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  t public.tenants;
  lim int;
  cnt int;
begin
  if not new.active then return new; end if;
  if tg_op = 'UPDATE' and old.active then return new; end if;
  select * into t from public.tenants where id = new.tenant_id;
  -- Business: sin límite (null)
  lim := case public.tenant_effective_plan(t) when 'plan_business' then null when 'plan_pro' then 3 else 1 end;
  if lim is null then return new; end if;
  select count(*) into cnt from public.employees where tenant_id = new.tenant_id and active and id <> new.id;
  if cnt >= lim then
    raise exception 'Tu plan permite hasta % profesional(es). Sube de plan para añadir más.', lim;
  end if;
  return new;
end; $$;
