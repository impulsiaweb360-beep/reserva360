-- =================================================================================
-- RESERVA360 PARTNERS + CORRECCIÓN DE SEGURIDAD DEL REGISTRO
-- =================================================================================
-- Ejecutar en Supabase → SQL Editor. Idempotente (se puede ejecutar varias veces).
-- Sin operaciones de borrado: los triggers y políticas solo se crean si no existen.
-- No borra ni modifica datos existentes. Solo crea tablas/funciones nuevas y
-- corrige la función que asigna el rol a las cuentas nuevas.
-- =================================================================================

-- ---------------------------------------------------------------------------------
-- 0) SEGURIDAD: el rol de una cuenta nueva ya NO puede ser 'super_admin' por los datos
--    del registro. Solo se aceptan tenant_admin (por defecto), employee y partner.
--    Los super administradores se crean exclusivamente desde el servidor (service role).
-- ---------------------------------------------------------------------------------
alter type public.user_role add value if not exists 'partner';

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  req text := coalesce(new.raw_user_meta_data->>'role', '');
  r text := case when req in ('tenant_admin', 'employee', 'partner') then req else 'tenant_admin' end;
begin
  insert into public.profiles (id, email, first_name, last_name, role)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data->>'first_name', ''),
    coalesce(new.raw_user_meta_data->>'last_name', ''),
    r::public.user_role
  )
  on conflict (id) do nothing;
  return new;
end; $$;

-- ---------------------------------------------------------------------------------
-- 1) Configuración global del programa (una fila)
-- ---------------------------------------------------------------------------------
create table if not exists public.partner_settings (
  id boolean primary key default true check (id),
  config jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.partner_settings enable row level security;
insert into public.partner_settings (id, config) values (true, '{
  "program_name": "Reserva360 Partners",
  "commission_rate": 20,
  "duration_months": 12,
  "model": "recurring",
  "payout_frequency": "monthly",
  "min_payout_cents": 5000,
  "hold_days": 30,
  "attribution_days": 90,
  "plan_rates": {},
  "require_tax_data": true,
  "commission_on_suspended": false,
  "cancellation_policy": "Si el cliente cancela, deja de generar comisiones mientras no existan nuevos pagos válidos. Si vuelve a pagar dentro de sus 12 meses, se reanudan.",
  "refund_policy": "Las devoluciones totales o parciales generan un ajuste negativo proporcional sobre la comisión del pago devuelto.",
  "failed_payment_policy": "Los pagos fallidos, impagos, pruebas gratuitas y facturas anuladas no generan comisión.",
  "returning_customer_policy": "Un cliente queda vinculado para siempre al primer partner que lo atribuyó; nunca se reasigna.",
  "terms_version": "2026-12",
  "terms_text": "",
  "attribution_policy": "Último clic válido de un partner aprobado, con una ventana de 90 días, hasta que el cliente crea su negocio.",
  "fraud_policy": "Prohibidos los autorreferidos, cuentas falsas, pujas por la marca Reserva360 en buscadores, spam y cualquier tráfico incentivado engañoso. El incumplimiento supone la anulación de comisiones y el bloqueo."
}'::jsonb) on conflict (id) do nothing;

-- ---------------------------------------------------------------------------------
-- 2) Partners y solicitudes
-- ---------------------------------------------------------------------------------
create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete restrict,
  code text unique check (code is null or code ~ '^[A-Z0-9]{4,16}$'),
  status text not null default 'pending' check (status in ('pending','info_requested','approved','rejected','suspended','blocked')),
  full_name text not null,
  company text,
  email text not null,
  phone text,
  country text,
  website text,
  socials text,
  promo_method text,
  promo_description text,
  partner_type text not null default 'individual' check (partner_type in ('individual','company')),
  tax_name text, tax_id text, tax_address text,
  payout_method text check (payout_method is null or payout_method in ('bank_transfer','paypal')),
  payout_details jsonb not null default '{}'::jsonb,
  custom_terms jsonb,             -- null = configuración global. { rate, duration_months, plan_rates }
  terms_accepted_at timestamptz,
  terms_version text,
  admin_notes text,
  approved_at timestamptz, approved_by uuid,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.partners enable row level security;
create unique index if not exists partners_email_uniq on public.partners (lower(email));

create table if not exists public.partner_applications (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners(id) on delete restrict,
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending','info_requested','approved','rejected')),
  reason text,
  reviewed_by uuid, reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.partner_applications enable row level security;
create index if not exists partner_applications_partner_idx on public.partner_applications (partner_id, created_at desc);

-- ---------------------------------------------------------------------------------
-- 3) Atribución: clics registrados en servidor y clientes referidos
-- ---------------------------------------------------------------------------------
create table if not exists public.partner_attributions (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners(id) on delete restrict,
  landing_path text,
  referrer_host text,
  ip_hash text,
  ua_hash text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
alter table public.partner_attributions enable row level security;
create index if not exists partner_attributions_partner_idx on public.partner_attributions (partner_id, created_at desc);

create table if not exists public.partner_referrals (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners(id) on delete restrict,
  tenant_id uuid not null unique references public.tenants(id) on delete restrict, -- un negocio = un único partner, para siempre
  user_id uuid,
  attribution_id uuid references public.partner_attributions(id),
  source text not null check (source in ('signup_metadata','cookie')),
  terms_snapshot jsonb not null,   -- condiciones congeladas al atribuir (no retroactivas)
  months_used numeric(6,2) not null default 0,
  first_paid_at timestamptz,
  last_paid_at timestamptz,
  status text not null default 'registered' check (status in ('registered','active','cancelled','completed','rejected')),
  created_at timestamptz not null default now()
);
alter table public.partner_referrals enable row level security;
create index if not exists partner_referrals_partner_idx on public.partner_referrals (partner_id, created_at desc);

-- ---------------------------------------------------------------------------------
-- 4) Comisiones (cada fila nace de un evento real de Stripe: source_key irrepetible)
-- ---------------------------------------------------------------------------------
create table if not exists public.partner_payout_requests (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners(id) on delete restrict,
  amount_cents integer not null check (amount_cents > 0),
  status text not null default 'requested' check (status in ('requested','approved','rejected','paid','cancelled')),
  reason text,
  decided_by uuid, decided_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.partner_payout_requests enable row level security;
-- Protección contra solicitudes duplicadas: una sola solicitud abierta por partner
create unique index if not exists partner_payout_one_open on public.partner_payout_requests (partner_id) where status in ('requested','approved');

create table if not exists public.partner_commissions (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners(id) on delete restrict,
  referral_id uuid not null references public.partner_referrals(id) on delete restrict,
  tenant_id uuid not null,
  kind text not null default 'commission' check (kind in ('commission','reversal','adjustment')),
  source_key text not null unique,              -- 'inv:<invoice_id>' | 'refund:<charge_id>:<total_refunded>' | 'adj:<uuid>'
  related_commission_id uuid references public.partner_commissions(id),
  stripe_invoice_id text,
  stripe_payment_intent text,
  stripe_charge_id text,
  plan_id text, billing_interval text,
  period_start timestamptz, period_end timestamptz,
  base_cents integer not null default 0,        -- importe neto cobrado (sin IVA) tras descuentos
  rate numeric(5,2) not null default 0,
  months_counted numeric(6,2) not null default 0,
  amount_cents integer not null,                -- negativo en reversos
  reversed_cents integer not null default 0,    -- acumulado revertido de esta comisión
  status text not null default 'pending' check (status in ('pending','approved','paid','rejected','reversed')),
  hold_until timestamptz,
  payout_request_id uuid references public.partner_payout_requests(id),
  concept text,
  reason text,
  created_by uuid,
  created_at timestamptz not null default now(),
  approved_at timestamptz
);
alter table public.partner_commissions enable row level security;
create index if not exists partner_commissions_partner_idx on public.partner_commissions (partner_id, created_at desc);
create index if not exists partner_commissions_pi_idx on public.partner_commissions (stripe_payment_intent);
create index if not exists partner_commissions_charge_idx on public.partner_commissions (stripe_charge_id);

create table if not exists public.partner_payouts (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.partner_payout_requests(id),
  partner_id uuid not null references public.partners(id) on delete restrict,
  amount_cents integer not null,
  method text,
  reference text,
  paid_at timestamptz not null default now(),
  paid_by uuid
);
alter table public.partner_payouts enable row level security;

-- ---------------------------------------------------------------------------------
-- 5) Materiales, auditoría y eventos de Stripe procesados por el módulo
-- ---------------------------------------------------------------------------------
create table if not exists public.partner_creatives (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  kind text not null check (kind in ('banner','image','logo','text','creative','link','document')),
  description text,
  url text,
  text_content text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.partner_creatives enable row level security;

create table if not exists public.partner_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  actor_role text,
  action text not null,
  entity text,
  entity_id text,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
alter table public.partner_audit_logs enable row level security;
create index if not exists partner_audit_logs_created_idx on public.partner_audit_logs (created_at desc);
-- Historial inmutable
create or replace function public.partner_audit_immutable() returns trigger language plpgsql as $$
begin raise exception 'partner_audit_logs es de solo inserción'; end; $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'partner_audit_no_change') then
    create trigger partner_audit_no_change before update or delete on public.partner_audit_logs
      for each row execute function public.partner_audit_immutable();
  end if;
end $$;

create table if not exists public.partner_stripe_events (
  event_id text primary key,
  type text not null,
  status text not null check (status in ('processed','ignored','failed')),
  result jsonb,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.partner_stripe_events enable row level security;

-- ---------------------------------------------------------------------------------
-- 6) Operaciones atómicas
-- ---------------------------------------------------------------------------------
-- Registrar la comisión de una factura cobrada (idempotente por source_key, con bloqueo del referido
-- para que dos eventos simultáneos no superen los meses disponibles).
create or replace function public.partner_record_invoice(
  p_referral uuid, p_invoice text, p_payment_intent text, p_charge text, p_plan text, p_interval text,
  p_period_start timestamptz, p_period_end timestamptz, p_base_cents integer, p_paid_at timestamptz, p_hold_days integer
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r public.partner_referrals;
  p public.partners;
  months_inv numeric := case when p_interval = 'year' then 12 else 1 end;
  dur numeric; rate numeric; remaining numeric; counted numeric; amount integer; cid uuid;
begin
  if exists (select 1 from public.partner_commissions where source_key = 'inv:' || p_invoice) then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;
  select * into r from public.partner_referrals where id = p_referral for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'no_referral'); end if;
  select * into p from public.partners where id = r.partner_id;
  if p.status <> 'approved' or p.deleted_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'partner_' || p.status);
  end if;
  if coalesce(p_base_cents, 0) <= 0 then return jsonb_build_object('ok', false, 'reason', 'zero_amount'); end if;
  dur := coalesce((r.terms_snapshot->>'duration_months')::numeric, 12);
  rate := coalesce((r.terms_snapshot->'plan_rates'->>coalesce(p_plan, ''))::numeric, (r.terms_snapshot->>'rate')::numeric, 0);
  remaining := dur - r.months_used;
  if remaining <= 0 then
    update public.partner_referrals set status = 'completed' where id = r.id and status <> 'completed';
    return jsonb_build_object('ok', false, 'reason', 'months_exhausted');
  end if;
  counted := least(months_inv, remaining);
  amount := round(p_base_cents * (counted / months_inv) * rate / 100.0);
  insert into public.partner_commissions (partner_id, referral_id, tenant_id, kind, source_key, stripe_invoice_id,
      stripe_payment_intent, stripe_charge_id, plan_id, billing_interval, period_start, period_end, base_cents, rate,
      months_counted, amount_cents, status, hold_until, concept)
    values (r.partner_id, r.id, r.tenant_id, 'commission', 'inv:' || p_invoice, p_invoice, p_payment_intent, p_charge,
      p_plan, p_interval, p_period_start, p_period_end, p_base_cents, rate, counted, amount, 'pending',
      coalesce(p_paid_at, now()) + make_interval(days => coalesce(p_hold_days, 30)),
      'Comisión ' || coalesce(p_plan, '') || ' (' || case when p_interval = 'year' then 'anual' else 'mensual' end || ')')
    returning id into cid;
  update public.partner_referrals set months_used = months_used + counted,
    first_paid_at = coalesce(first_paid_at, coalesce(p_paid_at, now())), last_paid_at = coalesce(p_paid_at, now()),
    status = case when months_used + counted >= dur then 'completed' else 'active' end
  where id = r.id;
  return jsonb_build_object('ok', true, 'commission_id', cid, 'amount_cents', amount, 'months_counted', counted);
end; $$;

-- Reverso proporcional por devolución (idempotente por el total devuelto acumulado del cargo)
create or replace function public.partner_record_refund(p_commission uuid, p_charge text, p_refunded_cents integer, p_charge_cents integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c public.partner_commissions;
  target integer; delta integer; key text; rid uuid; full_refund boolean;
begin
  select * into c from public.partner_commissions where id = p_commission and kind = 'commission' for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'no_commission'); end if;
  key := 'refund:' || p_charge || ':' || p_refunded_cents;
  if exists (select 1 from public.partner_commissions where source_key = key) then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;
  full_refund := p_refunded_cents >= p_charge_cents;
  target := case when full_refund then c.amount_cents else round(c.amount_cents::numeric * p_refunded_cents / greatest(p_charge_cents, 1)) end;
  delta := target - c.reversed_cents;
  if delta <= 0 then return jsonb_build_object('ok', true, 'nothing', true); end if;
  insert into public.partner_commissions (partner_id, referral_id, tenant_id, kind, source_key, related_commission_id,
      stripe_invoice_id, stripe_payment_intent, stripe_charge_id, plan_id, billing_interval, base_cents, rate, amount_cents,
      status, hold_until, concept)
    values (c.partner_id, c.referral_id, c.tenant_id, 'reversal', key, c.id, c.stripe_invoice_id, c.stripe_payment_intent,
      p_charge, c.plan_id, c.billing_interval, 0, c.rate, -delta,
      case when c.status in ('pending') then 'pending' else 'approved' end, c.hold_until,
      case when full_refund then 'Reverso por devolución total' else 'Ajuste por devolución parcial' end)
    returning id into rid;
  update public.partner_commissions set reversed_cents = target,
    status = case when full_refund and status = 'pending' then 'reversed' else status end
  where id = c.id;
  -- Una devolución total devuelve los meses consumidos al cliente referido
  if full_refund then
    update public.partner_referrals set months_used = greatest(months_used - c.months_counted, 0),
      status = case when status = 'completed' then 'active' else status end
    where id = c.referral_id;
    -- Si la comisión original seguía pendiente, este reverso y los reversos parciales anteriores
    -- se anulan también (la comisión entera desaparece del saldo: neto 0)
    if c.status = 'pending' then
      update public.partner_commissions set status = 'reversed'
      where (id = rid or (related_commission_id = c.id and kind = 'reversal')) and status = 'pending';
    end if;
  end if;
  return jsonb_build_object('ok', true, 'reversal_id', rid, 'delta', -delta);
end; $$;

-- Aprobar comisiones cuyo periodo de retención ha terminado
create or replace function public.partner_approve_due() returns integer language sql security definer set search_path = public as $$
  with u as (
    update public.partner_commissions set status = 'approved', approved_at = now()
    where status = 'pending' and hold_until <= now() returning 1
  ) select count(*)::int from u;
$$;

-- Solicitar cobro: reserva atómicamente las comisiones aprobadas y no asignadas
create or replace function public.partner_request_payout(p_partner uuid, p_min_cents integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare total integer; req uuid;
begin
  perform 1 from public.partners where id = p_partner for update;
  select coalesce(sum(amount_cents), 0) into total from public.partner_commissions
    where partner_id = p_partner and status = 'approved' and payout_request_id is null;
  if total < p_min_cents then return jsonb_build_object('ok', false, 'reason', 'below_minimum', 'available_cents', total); end if;
  insert into public.partner_payout_requests (partner_id, amount_cents) values (p_partner, total) returning id into req;
  update public.partner_commissions set payout_request_id = req
    where partner_id = p_partner and status = 'approved' and payout_request_id is null;
  return jsonb_build_object('ok', true, 'request_id', req, 'amount_cents', total);
exception when unique_violation then
  return jsonb_build_object('ok', false, 'reason', 'open_request_exists');
end; $$;

revoke all on function public.partner_record_invoice(uuid,text,text,text,text,text,timestamptz,timestamptz,integer,timestamptz,integer) from public, anon, authenticated;
revoke all on function public.partner_record_refund(uuid,text,integer,integer) from public, anon, authenticated;
revoke all on function public.partner_approve_due() from public, anon, authenticated;
revoke all on function public.partner_request_payout(uuid,integer) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------
-- 7) RLS: cada partner solo puede LEER lo suyo; nadie escribe desde el navegador.
--    Toda escritura pasa por el backend (service role) con validación de permisos.
-- ---------------------------------------------------------------------------------
alter table public.partner_settings enable row level security;
alter table public.partners enable row level security;
alter table public.partner_applications enable row level security;
alter table public.partner_attributions enable row level security;
alter table public.partner_referrals enable row level security;
alter table public.partner_commissions enable row level security;
alter table public.partner_payout_requests enable row level security;
alter table public.partner_payouts enable row level security;
alter table public.partner_creatives enable row level security;
alter table public.partner_audit_logs enable row level security;
alter table public.partner_stripe_events enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'partners_own_read') then
    create policy partners_own_read on public.partners for select using (user_id = auth.uid());
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'partner_referrals_own_read') then
    create policy partner_referrals_own_read on public.partner_referrals for select
  using (partner_id in (select id from public.partners where user_id = auth.uid()));
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'partner_commissions_own_read') then
    create policy partner_commissions_own_read on public.partner_commissions for select
  using (partner_id in (select id from public.partners where user_id = auth.uid()));
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'partner_payout_requests_own_read') then
    create policy partner_payout_requests_own_read on public.partner_payout_requests for select
  using (partner_id in (select id from public.partners where user_id = auth.uid()));
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'partner_payouts_own_read') then
    create policy partner_payouts_own_read on public.partner_payouts for select
  using (partner_id in (select id from public.partners where user_id = auth.uid()));
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'partner_creatives_read') then
    create policy partner_creatives_read on public.partner_creatives for select
  using (active and exists (select 1 from public.partners where user_id = auth.uid() and status = 'approved'));
  end if;
end $$;
