// API del partner y endpoints públicos del programa (registro, login, seguimiento de clics).
import { NextResponse } from 'next/server';
import { cookies, headers } from 'next/headers';
import { createClient } from '@supabase/supabase-js';
import { Resend } from 'resend';
import { createSupabaseAdminClient, createSupabaseServerClient } from '@/lib/supabase/server';
import { SITE_EMAIL } from '@/lib/site';
import {
  requirePartner, getSettings, effectiveTerms, audit, trackClick, balances, payoutReadiness, clientRef, REF_COOKIE,
} from '@/lib/partners/server';

export const dynamic = 'force-dynamic';
const json = (d, s = 200) => NextResponse.json(d, { status: s });
const str = (v, n = 300) => (v == null ? '' : String(v).trim().slice(0, n));
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const hits = new Map(); // límite simple por IP (por instancia)
const limited = (key, max) => {
  const now = Date.now(); const arr = (hits.get(key) || []).filter((t) => now - t < 3600000);
  arr.push(now); hits.set(key, arr); return arr.length > max;
};
async function origin() {
  const h = await headers();
  return `${h.get('x-forwarded-proto') || 'https'}://${h.get('x-forwarded-host') || h.get('host')}`;
}
async function ipOf() { const h = await headers(); return (h.get('x-forwarded-for') || '').split(',')[0].trim() || 'na'; }

export async function sendAdminEmail(subject, html) {
  if (!process.env.RESEND_API_KEY) return;
  try {
    await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev',
      to: process.env.SUPERADMIN_EMAIL || SITE_EMAIL, subject, html,
    });
  } catch (e) { console.error('[partners] email', e?.message); }
}
const esc = (s) => String(s || '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

// Campos que el partner puede ver de sí mismo (sin notas internas)
const publicPartner = (p) => { const { admin_notes, approved_by, ...rest } = p; return rest; };

async function handle(request, { params }) {
  const path = (await params).path || [];
  const [a, b] = path;
  const method = request.method;
  const admin = createSupabaseAdminClient();

  // ---------------- Público ----------------
  if (a === 'track' && method === 'POST') {
    const body = await request.json().catch(() => ({}));
    if (limited(`t:${await ipOf()}`, 120)) return json({ ok: false }, 429);
    const h = await headers();
    const at = await trackClick(admin, { code: body.code, path: body.path, referrer: h.get('referer'), ip: await ipOf(), ua: h.get('user-agent') });
    if (!at) return json({ ok: false });
    const res = json({ ok: true, attribution_id: at.id });
    // Cookie persistente SOLO con consentimiento (RGPD/LSSI). Sin consentimiento se mantiene en memoria y en el registro.
    if (body.consent === true) {
      res.cookies.set(REF_COOKIE, at.id, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', expires: new Date(at.expires_at) });
    }
    return res;
  }

  if (a === 'apply' && method === 'POST') {
    const f = await request.json().catch(() => ({}));
    if (f.company_website) return json({ ok: true }); // trampa antispam
    if (limited(`a:${await ipOf()}`, 5)) return json({ error: 'Demasiadas solicitudes. Inténtalo más tarde.' }, 429);
    const email = str(f.email, 200).toLowerCase();
    const errors = {};
    if (str(f.full_name).length < 3) errors.full_name = 'Indica tu nombre y apellidos';
    if (!EMAIL_RE.test(email)) errors.email = 'Email no válido';
    if (String(f.password || '').length < 8) errors.password = 'Mínimo 8 caracteres';
    if (str(f.promo_description, 2000).length < 20) errors.promo_description = 'Cuéntanos cómo promocionarás Reserva360 (mín. 20 caracteres)';
    if (!str(f.country)) errors.country = 'Indica tu país';
    if (f.accept_terms !== true) errors.accept_terms = 'Debes aceptar los términos y la política de privacidad';
    if (Object.keys(errors).length) return json({ error: 'Revisa los campos marcados', errors }, 400);
    // El partner usa un email distinto al de cualquier cuenta existente (negocio, empleado o admin)
    const { data: exists } = await admin.from('profiles').select('id').ilike('email', email).maybeSingle();
    if (exists) return json({ error: 'Este email ya tiene una cuenta en Reserva360. Usa un email distinto para tu cuenta de partner.', errors: { email: 'Email ya registrado' } }, 409);
    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
    const [first, ...rest] = str(f.full_name).split(' ');
    const { data: su, error: suErr } = await anon.auth.signUp({
      email, password: String(f.password),
      options: { emailRedirectTo: `${await origin()}/auth/callback?next=/partners/panel`, data: { first_name: first, last_name: rest.join(' '), role: 'partner' } },
    });
    if (suErr) return json({ error: suErr.message }, 400);
    if (!su?.user || (su.user.identities && su.user.identities.length === 0)) return json({ error: 'Este email ya está registrado.' }, 409);
    const cfg = await getSettings(admin);
    const row = {
      user_id: su.user.id, status: 'pending', full_name: str(f.full_name, 120), company: str(f.company, 160) || null, email,
      phone: str(f.phone, 40) || null, country: str(f.country, 60), website: str(f.website, 200) || null, socials: str(f.socials, 500) || null,
      promo_method: str(f.promo_method, 80) || null, promo_description: str(f.promo_description, 2000),
      partner_type: f.partner_type === 'company' ? 'company' : 'individual',
      tax_name: str(f.tax_name, 160) || null, tax_id: str(f.tax_id, 40) || null, tax_address: str(f.tax_address, 300) || null,
      terms_accepted_at: new Date().toISOString(), terms_version: cfg.terms_version || null,
    };
    const { data: p, error: pErr } = await admin.from('partners').insert(row).select('id').single();
    if (pErr) return json({ error: 'No se pudo guardar la solicitud' }, 500);
    const { password, accept_terms, ...payload } = f;
    await admin.from('partner_applications').insert({ partner_id: p.id, payload });
    await audit(admin, { actor: su.user.id, role: 'partner', action: 'application.submitted', entity: 'partner', entityId: p.id, after: { email, country: row.country } });
    await sendAdminEmail(`Nueva solicitud de partner: ${row.full_name}`,
      `<p>Nueva solicitud en Reserva360 Partners.</p><ul><li><b>Nombre:</b> ${esc(row.full_name)}</li><li><b>Empresa:</b> ${esc(row.company || '-')}</li><li><b>Email:</b> ${esc(email)}</li><li><b>País:</b> ${esc(row.country)}</li><li><b>Método:</b> ${esc(row.promo_method || '-')}</li></ul><p>${esc(row.promo_description)}</p><p>Revísala en el panel: Super Admin → Partners → Solicitudes.</p>`);
    return json({ ok: true });
  }

  if (a === 'login' && method === 'POST') {
    const f = await request.json().catch(() => ({}));
    if (limited(`l:${await ipOf()}`, 30)) return json({ error: 'Demasiados intentos. Espera un poco.' }, 429);
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email: str(f.email, 200).toLowerCase(), password: String(f.password || '') });
    if (error) return json({ error: /confirm/i.test(error.message) ? 'Confirma tu email desde el enlace que te enviamos.' : 'Email o contraseña incorrectos' }, 401);
    const { data: prof } = await admin.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
    if (prof?.role !== 'partner') { await supabase.auth.signOut(); return json({ error: 'Esta cuenta no es de partner. Entra desde el acceso de negocios.' }, 403); }
    return json({ ok: true });
  }
  if (a === 'logout' && method === 'POST') {
    const supabase = await createSupabaseServerClient(); await supabase.auth.signOut(); return json({ ok: true });
  }

  // ---------------- Área privada del partner ----------------
  const s = await requirePartner();
  if (s.error) return s.error;
  const { partner } = s;
  const cfg = await getSettings(admin);

  if (a === 'me' && method === 'GET') {
    return json({
      partner: publicPartner(partner),
      terms: effectiveTerms(partner, cfg),
      program: {
        name: cfg.program_name, min_payout_cents: cfg.min_payout_cents, hold_days: cfg.hold_days, attribution_days: cfg.attribution_days,
        policies: { cancellation: cfg.cancellation_policy, refund: cfg.refund_policy, failed: cfg.failed_payment_policy, returning: cfg.returning_customer_policy, attribution: cfg.attribution_policy, fraud: cfg.fraud_policy, terms: cfg.terms_text, terms_version: cfg.terms_version },
      },
      missing_for_payout: payoutReadiness(partner, cfg),
    });
  }

  if (a === 'profile' && method === 'PUT') {
    const f = await request.json().catch(() => ({}));
    const upd = {};
    for (const k of ['full_name', 'company', 'phone', 'country', 'website', 'socials', 'promo_method', 'promo_description', 'tax_name', 'tax_id', 'tax_address']) if (k in f) upd[k] = str(f[k], k === 'promo_description' ? 2000 : 300) || null;
    if ('partner_type' in f) upd.partner_type = f.partner_type === 'company' ? 'company' : 'individual';
    if ('payout_method' in f) upd.payout_method = ['bank_transfer', 'paypal'].includes(f.payout_method) ? f.payout_method : null;
    if (f.payout_details) {
      const iban = str(f.payout_details.iban, 40).replace(/\s+/g, '').toUpperCase();
      if (iban && !/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return json({ error: 'IBAN no válido' }, 400);
      const pp = str(f.payout_details.paypal_email, 200);
      if (pp && !EMAIL_RE.test(pp)) return json({ error: 'Email de PayPal no válido' }, 400);
      upd.payout_details = { iban: iban || null, holder: str(f.payout_details.holder, 120) || null, paypal_email: pp || null };
    }
    if (f.accept_terms === true) { upd.terms_accepted_at = new Date().toISOString(); upd.terms_version = cfg.terms_version || null; }
    if (upd.full_name === null) return json({ error: 'El nombre es obligatorio' }, 400);
    upd.updated_at = new Date().toISOString();
    const before = Object.fromEntries(Object.keys(upd).map((k) => [k, k === 'payout_details' ? '[datos de pago]' : partner[k]]));
    const { data, error } = await admin.from('partners').update(upd).eq('id', partner.id).select('*').single();
    if (error) return json({ error: error.message }, 400);
    await audit(admin, { actor: s.user.id, role: 'partner', action: 'partner.profile_updated', entity: 'partner', entityId: partner.id, before, after: { ...upd, payout_details: upd.payout_details ? '[datos de pago]' : undefined } });
    return json({ partner: publicPartner(data), missing_for_payout: payoutReadiness(data, cfg) });
  }

  // A partir de aquí: solo partners aprobados (los pendientes ven su estado en /me)
  if (partner.status !== 'approved' && !(partner.status === 'suspended' && method === 'GET')) return json({ error: 'Tu cuenta de partner no está aprobada' }, 403);
  await admin.rpc('partner_approve_due');

  const [{ data: comms }, { data: reqs }, { data: refs }] = await Promise.all([
    admin.from('partner_commissions').select('*').eq('partner_id', partner.id).order('created_at', { ascending: false }),
    admin.from('partner_payout_requests').select('*').eq('partner_id', partner.id).order('created_at', { ascending: false }),
    admin.from('partner_referrals').select('*').eq('partner_id', partner.id).order('created_at', { ascending: false }),
  ]);
  const commissions = comms || []; const requests = reqs || []; const referrals = refs || [];

  if (a === 'summary') {
    const { count: clicks } = await admin.from('partner_attributions').select('id', { count: 'exact', head: true }).eq('partner_id', partner.id);
    const paying = referrals.filter((r) => r.status === 'active').length;
    const converted = referrals.filter((r) => r.first_paid_at).length;
    return json({
      clicks: clicks || 0, referrals: referrals.length, registered: referrals.length, active_paying: paying, conversions: converted,
      conversion_rate: referrals.length ? Math.round((converted / referrals.length) * 1000) / 10 : 0,
      balances: balances(commissions, requests),
    });
  }

  if (a === 'referrals') {
    const ids = referrals.map((r) => r.tenant_id);
    const { data: ts } = ids.length ? await admin.from('tenants').select('id, plan_id, subscription_status').in('id', ids) : { data: [] };
    const tmap = Object.fromEntries((ts || []).map((t) => [t.id, t]));
    return json({
      referrals: referrals.map((r) => {
        const mine = commissions.filter((c) => c.referral_id === r.id && !['rejected', 'reversed'].includes(c.status));
        const last = commissions.find((c) => c.referral_id === r.id && c.kind === 'commission');
        return {
          id: r.id, client: clientRef(r.tenant_id), registered_at: r.created_at, first_paid_at: r.first_paid_at,
          plan: tmap[r.tenant_id]?.plan_id || null, subscription_status: tmap[r.tenant_id]?.subscription_status || null,
          last_amount_cents: last?.base_cents || null, commission_cents: mine.reduce((sum, c) => sum + c.amount_cents, 0),
          months_left: Math.max(0, Number(r.terms_snapshot?.duration_months || 12) - Number(r.months_used || 0)), status: r.status,
          rate: r.terms_snapshot?.rate,
        };
      }),
    });
  }

  if (a === 'commissions') {
    const sp = new URL(request.url).searchParams;
    const st = sp.get('status'); const from = sp.get('from'); const to = sp.get('to');
    const refMap = Object.fromEntries(referrals.map((r) => [r.id, clientRef(r.tenant_id)]));
    const list = commissions.filter((c) => (!st || c.status === st) && (!from || c.created_at >= from) && (!to || c.created_at <= `${to}T23:59:59`))
      .map((c) => ({ id: c.id, created_at: c.created_at, client: refMap[c.referral_id], kind: c.kind, concept: c.concept, amount_cents: c.amount_cents, base_cents: c.base_cents, rate: c.rate, period_start: c.period_start, period_end: c.period_end, status: c.status, hold_until: c.hold_until, reason: c.reason }));
    return json({ commissions: list });
  }

  if (a === 'payouts' && method === 'GET') {
    const { data: pays } = await admin.from('partner_payouts').select('*').eq('partner_id', partner.id).order('paid_at', { ascending: false });
    return json({ balances: balances(commissions, requests), requests, payouts: pays || [], min_payout_cents: cfg.min_payout_cents, missing_for_payout: payoutReadiness(partner, cfg) });
  }

  if (a === 'payouts' && b === 'request' && method === 'POST') {
    if (partner.status !== 'approved') return json({ error: 'Tu cuenta no puede solicitar cobros ahora' }, 403);
    const { data: open } = await admin.from('partner_payout_requests').select('id').eq('partner_id', partner.id).in('status', ['requested', 'approved']).maybeSingle();
    if (open) return json({ error: 'Ya tienes una solicitud de cobro en curso', reason: 'open_request_exists' }, 409);
    const missing = payoutReadiness(partner, cfg);
    if (missing.length) return json({ error: 'Completa tus datos antes de solicitar el cobro', missing }, 400);
    const { data, error } = await admin.rpc('partner_request_payout', { p_partner: partner.id, p_min_cents: Number(cfg.min_payout_cents || 5000) });
    if (error) return json({ error: error.message }, 500);
    if (!data?.ok) {
      const msg = data?.reason === 'open_request_exists' ? 'Ya tienes una solicitud de cobro en curso' : `Necesitas al menos ${(Number(cfg.min_payout_cents || 5000) / 100).toFixed(2)} € aprobados`;
      return json({ error: msg, reason: data?.reason }, 409);
    }
    await audit(admin, { actor: s.user.id, role: 'partner', action: 'payout.requested', entity: 'payout_request', entityId: data.request_id, after: { amount_cents: data.amount_cents } });
    await sendAdminEmail(`Solicitud de cobro de partner: ${(data.amount_cents / 100).toFixed(2)} €`, `<p>${esc(partner.full_name)} (${esc(partner.code)}) ha solicitado el cobro de <b>${(data.amount_cents / 100).toFixed(2)} €</b>. Revísala en Super Admin → Partners → Pagos.</p>`);
    return json({ ok: true, ...data });
  }

  if (a === 'creatives') {
    const { data } = await admin.from('partner_creatives').select('*').eq('active', true).order('created_at', { ascending: false });
    return json({ creatives: data || [] });
  }

  return json({ error: 'No encontrado' }, 404);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
