// Reserva360 Partners — lógica de servidor (solo backend, siempre con service role + comprobación de permisos).
// Regla crítica: las comisiones SOLO nacen de eventos de Stripe verificados (webhook firmado) o de la
// conciliación que lee los mismos pagos reales desde la API de Stripe. Nunca desde el navegador.
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getSessionProfile } from '@/lib/auth-server';
import { PLANS } from '@/lib/plans';

export const PARTNER_STATUSES = ['pending', 'info_requested', 'approved', 'rejected', 'suspended', 'blocked'];
export const REF_COOKIE = 'r360_ref';
const sha = (v) => crypto.createHash('sha256').update(String(v || '')).digest('hex').slice(0, 32);

// ---------- Sesión / permisos ----------
export async function requirePartner({ approvedOnly = false } = {}) {
  const s = await getSessionProfile();
  if (!s) return { error: NextResponse.json({ error: 'Inicia sesión como partner' }, { status: 401 }) };
  if (s.profile.role !== 'partner') return { error: NextResponse.json({ error: 'Esta cuenta no es de partner' }, { status: 403 }) };
  const { data: partner } = await s.admin.from('partners').select('*').eq('user_id', s.user.id).is('deleted_at', null).maybeSingle();
  if (!partner) return { error: NextResponse.json({ error: 'Partner no encontrado' }, { status: 404 }) };
  if (approvedOnly && partner.status !== 'approved') return { error: NextResponse.json({ error: 'Tu cuenta de partner no está aprobada' }, { status: 403 }) };
  return { ...s, partner };
}
export async function requireSuperAdmin() {
  const s = await getSessionProfile();
  if (!s) return { error: NextResponse.json({ error: 'No autorizado' }, { status: 401 }) };
  if (s.profile.role !== 'super_admin') return { error: NextResponse.json({ error: 'Solo super administradores' }, { status: 403 }) };
  return s;
}

// ---------- Configuración y auditoría ----------
export async function getSettings(admin) {
  const { data } = await admin.from('partner_settings').select('config').eq('id', true).maybeSingle();
  return data?.config || {};
}
// Condiciones efectivas de un partner (personalizadas o globales)
export function effectiveTerms(partner, cfg) {
  const c = partner?.custom_terms || {};
  return {
    rate: Number(c.rate ?? cfg.commission_rate ?? 20),
    duration_months: Number(c.duration_months ?? cfg.duration_months ?? 12),
    plan_rates: { ...(cfg.plan_rates || {}), ...(c.plan_rates || {}) },
    model: cfg.model || 'recurring',
  };
}
export async function audit(admin, { actor, role, action, entity, entityId, before, after }) {
  await admin.from('partner_audit_logs').insert({
    actor_id: actor || null, actor_role: role || null, action, entity, entity_id: entityId ? String(entityId) : null,
    before: before ?? null, after: after ?? null,
  });
}

// ---------- Código de partner ----------
export async function generateCode(admin, name) {
  const base = String(name || 'PARTNER').normalize('NFD').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6) || 'PARTNER';
  for (let i = 0; i < 10; i++) {
    const code = (base + crypto.randomInt(100, 9999)).slice(0, 12);
    const { data } = await admin.from('partners').select('id').eq('code', code).maybeSingle();
    if (!data) return code;
  }
  return 'P' + crypto.randomBytes(5).toString('hex').toUpperCase();
}

// ---------- Atribución ----------
// Clic registrado en servidor (verificable): devuelve el id de atribución
export async function trackClick(admin, { code, path, referrer, ip, ua }) {
  const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
  if (!clean) return null;
  const { data: p } = await admin.from('partners').select('id, status, deleted_at').eq('code', clean).maybeSingle();
  if (!p || p.status !== 'approved' || p.deleted_at) return null;
  const cfg = await getSettings(admin);
  const days = Number(cfg.attribution_days || 90);
  let host = null; try { host = referrer ? new URL(referrer).host : null; } catch { /* */ }
  const { data } = await admin.from('partner_attributions').insert({
    partner_id: p.id, landing_path: String(path || '/').slice(0, 200), referrer_host: host,
    ip_hash: ip ? sha(ip) : null, ua_hash: ua ? sha(ua) : null,
    expires_at: new Date(Date.now() + days * 86400000).toISOString(),
  }).select('id, expires_at').single();
  return data;
}

// Vincula un negocio recién creado a su partner (una sola vez, nunca se reasigna). No lanza errores.
export async function attributeTenant(admin, { user, tenant, cookieRef }) {
  try {
    const candidates = [user?.user_metadata?.r360_ref, cookieRef].filter(Boolean); // metadatos del registro primero
    for (const ref of candidates) {
      if (!/^[0-9a-f-]{36}$/i.test(String(ref))) continue;
      const { data: at } = await admin.from('partner_attributions').select('id, partner_id, expires_at').eq('id', ref).maybeSingle();
      if (!at || new Date(at.expires_at) < new Date()) continue;
      const { data: p } = await admin.from('partners').select('*').eq('id', at.partner_id).maybeSingle();
      if (!p || p.status !== 'approved' || p.deleted_at) continue;
      // Antiautorreferido: misma cuenta o mismo email que el partner
      if (p.user_id === user.id || String(p.email).toLowerCase() === String(user.email).toLowerCase()) {
        await audit(admin, { action: 'attribution.self_referral_blocked', entity: 'tenant', entityId: tenant.id, after: { partner_id: p.id } });
        return null;
      }
      const cfg = await getSettings(admin);
      const { data, error } = await admin.from('partner_referrals').insert({
        partner_id: p.id, tenant_id: tenant.id, user_id: user.id, attribution_id: at.id,
        source: ref === cookieRef && ref !== user?.user_metadata?.r360_ref ? 'cookie' : 'signup_metadata',
        terms_snapshot: effectiveTerms(p, cfg),
      }).select('id').single();
      if (error) return null; // ya atribuido (único por negocio)
      await audit(admin, { action: 'referral.created', entity: 'partner_referral', entityId: data.id, after: { partner_id: p.id, tenant_id: tenant.id } });
      return data;
    }
  } catch (e) {
    console.error('[partners] atribución', e?.message);
  }
  return null;
}

// ---------- Integración Stripe ----------
const planOfPrice = (price) => {
  const meta = price?.metadata?.r360_plan;
  if (meta) return `plan_${meta}`;
  const amt = price?.unit_amount;
  const p = PLANS.find((x) => Math.round((x.monthly || 0) * 100) === amt || Math.round((x.yearly || 0) * 100) === amt);
  return p?.id || null;
};
// Importe neto cobrado SIN IVA y tras descuentos (Stripe ya resta descuentos del total)
const netCents = (inv) => {
  const paid = Number(inv.amount_paid || 0);
  const tax = Array.isArray(inv.total_taxes) ? inv.total_taxes.reduce((s, t) => s + Number(t.amount || 0), 0) : Number(inv.tax || 0);
  const excl = inv.total_excluding_tax != null ? Number(inv.total_excluding_tax) : paid - tax;
  return Math.max(0, Math.min(paid - tax, excl));
};
async function paymentRefsOf(stripe, inv) {
  let pi = typeof inv.payment_intent === 'string' ? inv.payment_intent : inv.payment_intent?.id || null;
  let charge = typeof inv.charge === 'string' ? inv.charge : inv.charge?.id || null;
  if (!pi && stripe.invoicePayments?.list) {
    try {
      const r = await stripe.invoicePayments.list({ invoice: inv.id, limit: 3 });
      const pay = r.data.find((x) => x.status === 'paid') || r.data[0];
      pi = pay?.payment?.payment_intent || pi;
      charge = pay?.payment?.charge || charge;
    } catch { /* API antigua */ }
  }
  return { pi, charge };
}

async function tenantOfInvoice(admin, stripe, inv) {
  const subId = typeof inv.subscription === 'string' ? inv.subscription : inv.subscription?.id || inv.parent?.subscription_details?.subscription || null;
  let tenantId = inv.subscription_details?.metadata?.tenant_id || inv.parent?.subscription_details?.metadata?.tenant_id || null;
  if (!tenantId && subId) {
    try { tenantId = (await stripe.subscriptions.retrieve(subId)).metadata?.tenant_id || null; } catch { /* */ }
  }
  if (!tenantId && inv.customer) {
    const { data } = await admin.from('tenants').select('id').eq('stripe_customer_id', inv.customer).maybeSingle();
    tenantId = data?.id || null;
  }
  return { tenantId, subId };
}

// Factura cobrada → comisión (idempotente por factura)
export async function processPaidInvoice(admin, stripe, inv) {
  if (inv.status !== 'paid' || !(Number(inv.amount_paid) > 0)) return { skipped: 'no_cobrada' };
  const { tenantId } = await tenantOfInvoice(admin, stripe, inv);
  if (!tenantId) return { skipped: 'sin_negocio' };
  const { data: ref } = await admin.from('partner_referrals').select('id').eq('tenant_id', tenantId).maybeSingle();
  if (!ref) return { skipped: 'sin_partner' };
  const line = (inv.lines?.data || []).find((l) => Number(l.amount) > 0) || inv.lines?.data?.[0] || {};
  const price = line.price || line.pricing?.price_details?.price || null;
  let priceObj = price && typeof price === 'object' ? price : null;
  if (!priceObj && typeof price === 'string') { try { priceObj = await stripe.prices.retrieve(price); } catch { /* */ } }
  const interval = priceObj?.recurring?.interval || (line.period && line.period.end - line.period.start > 40 * 86400 ? 'year' : 'month');
  const cfg = await getSettings(admin);
  const { pi, charge } = await paymentRefsOf(stripe, inv);
  const paidAt = inv.status_transitions?.paid_at ? new Date(inv.status_transitions.paid_at * 1000).toISOString() : new Date().toISOString();
  const { data, error } = await admin.rpc('partner_record_invoice', {
    p_referral: ref.id, p_invoice: inv.id, p_payment_intent: pi, p_charge: charge, p_plan: planOfPrice(priceObj),
    p_interval: interval, p_period_start: line.period?.start ? new Date(line.period.start * 1000).toISOString() : null,
    p_period_end: line.period?.end ? new Date(line.period.end * 1000).toISOString() : null,
    p_base_cents: netCents(inv), p_paid_at: paidAt, p_hold_days: Number(cfg.hold_days ?? 30),
  });
  if (error) throw new Error(error.message);
  return data;
}

// Cargo con devolución (total o parcial) → reverso proporcional
export async function processRefundedCharge(admin, stripe, charge) {
  const pi = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id;
  let q = admin.from('partner_commissions').select('id').eq('kind', 'commission');
  q = pi ? q.or(`stripe_payment_intent.eq.${pi},stripe_charge_id.eq.${charge.id}`) : q.eq('stripe_charge_id', charge.id);
  let { data: c } = await q.maybeSingle();
  if (!c && charge.invoice) {
    const invId = typeof charge.invoice === 'string' ? charge.invoice : charge.invoice.id;
    ({ data: c } = await admin.from('partner_commissions').select('id').eq('source_key', `inv:${invId}`).maybeSingle());
  }
  if (!c) return { skipped: 'sin_comision' };
  const { data, error } = await admin.rpc('partner_record_refund', {
    p_commission: c.id, p_charge: charge.id, p_refunded_cents: Number(charge.amount_refunded || 0), p_charge_cents: Number(charge.amount || 0),
  });
  if (error) throw new Error(error.message);
  return data;
}

// Punto de entrada desde el webhook de Stripe ya verificado. Aislado: nunca rompe el webhook principal.
export async function handlePartnerStripeEvent(admin, stripe, event) {
  const handled = ['invoice.paid', 'charge.refunded', 'customer.subscription.deleted'];
  if (!handled.includes(event.type)) return;
  const { data: prev } = await admin.from('partner_stripe_events').select('status').eq('event_id', event.id).maybeSingle();
  if (prev?.status === 'processed' || prev?.status === 'ignored') return; // ya procesado (idempotencia)
  try {
    let result = null;
    const obj = event.data.object;
    if (event.type === 'invoice.paid') result = await processPaidInvoice(admin, stripe, obj);
    if (event.type === 'charge.refunded') result = await processRefundedCharge(admin, stripe, obj);
    if (event.type === 'customer.subscription.deleted' && obj.metadata?.tenant_id) {
      await admin.from('partner_referrals').update({ status: 'cancelled' }).eq('tenant_id', obj.metadata.tenant_id).eq('status', 'active');
      result = { cancelled: true };
    }
    await admin.from('partner_stripe_events').upsert({ event_id: event.id, type: event.type, status: result?.skipped ? 'ignored' : 'processed', result, error: null, updated_at: new Date().toISOString() });
  } catch (e) {
    console.error(JSON.stringify({ tag: 'partners_webhook', event: event.id, type: event.type, error: String(e?.message || e) }));
    await admin.from('partner_stripe_events').upsert({ event_id: event.id, type: event.type, status: 'failed', error: String(e?.message || e).slice(0, 500), updated_at: new Date().toISOString() });
  }
}

// Conciliación diaria con Stripe: comisiones de facturas cobradas sin registrar y devoluciones no reflejadas
export async function reconcile(admin, stripe, { days = 40 } = {}) {
  const out = { approved: 0, invoices: 0, created: 0, refunds: 0, retried: 0, errors: [] };
  const { data: n } = await admin.rpc('partner_approve_due');
  out.approved = n || 0;
  const { data: refs } = await admin.from('partner_referrals').select('tenant_id');
  const ids = (refs || []).map((r) => r.tenant_id);
  if (!ids.length || !stripe) return out;
  const { data: tenants } = await admin.from('tenants').select('id, stripe_customer_id').in('id', ids).not('stripe_customer_id', 'is', null);
  const since = Math.floor(Date.now() / 1000) - days * 86400;
  for (const t of tenants || []) {
    try {
      const invs = await stripe.invoices.list({ customer: t.stripe_customer_id, status: 'paid', created: { gte: since }, limit: 50 });
      for (const inv of invs.data) {
        out.invoices++;
        const r = await processPaidInvoice(admin, stripe, inv);
        if (r?.commission_id) out.created++;
      }
      const charges = await stripe.charges.list({ customer: t.stripe_customer_id, created: { gte: since - 120 * 86400 }, limit: 50 });
      for (const ch of charges.data.filter((x) => Number(x.amount_refunded) > 0)) {
        const r = await processRefundedCharge(admin, stripe, ch);
        if (r?.reversal_id) out.refunds++;
      }
    } catch (e) { out.errors.push(`${t.id}: ${String(e?.message || e).slice(0, 120)}`); }
  }
  return out;
}

// ---------- Saldos ----------
export function balances(commissions = [], requests = []) {
  const sum = (f) => commissions.filter(f).reduce((s, c) => s + c.amount_cents, 0);
  return {
    generated: sum((c) => c.status !== 'rejected' && c.status !== 'reversed'),
    pending: sum((c) => c.status === 'pending'),
    approved: sum((c) => c.status === 'approved'),
    available: sum((c) => c.status === 'approved' && !c.payout_request_id),
    in_request: sum((c) => c.status === 'approved' && c.payout_request_id),
    paid: sum((c) => c.status === 'paid'),
    open_request: requests.find((r) => ['requested', 'approved'].includes(r.status)) || null,
  };
}

// Requisitos fiscales y de pago antes de liquidar
export function payoutReadiness(partner, cfg) {
  const missing = [];
  if (!partner.terms_accepted_at) missing.push('Aceptar los términos del programa');
  if (cfg.require_tax_data !== false) {
    if (!partner.tax_name) missing.push('Nombre o razón social fiscal');
    if (!partner.tax_id) missing.push('NIF / CIF / VAT');
    if (!partner.tax_address) missing.push('Dirección fiscal');
    if (!partner.country) missing.push('País de residencia');
  }
  if (!partner.payout_method) missing.push('Método de cobro');
  if (partner.payout_method === 'bank_transfer' && !partner.payout_details?.iban) missing.push('IBAN');
  if (partner.payout_method === 'paypal' && !partner.payout_details?.paypal_email) missing.push('Email de PayPal');
  return missing;
}

// Identificador interno y anónimo del cliente para el partner (privacidad)
export const clientRef = (tenantId) => 'CLI-' + sha(tenantId).slice(0, 8).toUpperCase();

export function toCsv(rows, cols) {
  const esc = (v) => { const s = v == null ? '' : String(v); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return '\ufeff' + [cols.map((c) => c[1]).join(';'), ...rows.map((r) => cols.map((c) => esc(typeof c[0] === 'function' ? c[0](r) : r[c[0]])).join(';'))].join('\n');
}
