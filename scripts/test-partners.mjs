// Pruebas de integración de Reserva360 Partners (Supabase real + Stripe modo prueba). Prefijo "ZZ Partner".
// Ejecutar: npx esbuild scripts/test-partners.mjs --bundle --platform=node --format=esm --alias:@=/app --external:next --external:next/* --outfile=/app/.tp.mjs && node --env-file=/app/.env /app/.tp.mjs
import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';
import { randomBytes } from 'crypto';
import { attributeTenant } from '@/lib/partners/server';

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const sb = createClient(URL_, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
if (!process.env.STRIPE_SECRET_KEY.startsWith('sk_test_')) throw new Error('Solo con clave de PRUEBA de Stripe');
const APP = 'http://localhost:3000';
const REF = new URL(URL_).hostname.split('.')[0];
const RAW = randomBytes(3).toString('hex');
const TAG = `zzp${RAW}`;
const results = [];
const ok = (name, cond, extra = '') => { results.push({ name, pass: Boolean(cond) }); console.log(`${cond ? 'PASA ' : 'FALLA'} · ${name}${extra ? ` — ${extra}` : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const created = { users: [], tenants: [], clocks: [], customers: [], events: [], creatives: [], emails: [] };
const WH_KEY = `stripe_webhook_secret_platform:test-${TAG}`;
const WH_SECRET = `whsec_${randomBytes(24).toString('hex')}`;
const XFF = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
const SA = { email: 'reserva360.app@gmail.com', password: 'Reserva360_79' };

const mkEmail = (l) => { const e = `zz.partner+${TAG}${l}@example.com`; created.emails.push(e); return e; };
async function makeUser(label, role, { confirm = true, meta = {} } = {}) {
  const email = mkEmail(label);
  const password = `Pw-${randomBytes(6).toString('hex')}`;
  const { data, error } = await sb.auth.admin.createUser({ email, password, email_confirm: confirm, user_metadata: { first_name: `ZZ ${label}`, ...(role ? { role } : {}), ...meta } });
  if (error) throw error;
  created.users.push(data.user.id);
  return { id: data.user.id, email, password, user: data.user };
}
async function makeTenant(label) {
  const { data: t, error } = await sb.from('tenants').insert({
    slug: `${TAG}-${label}`, name: `ZZ Partner ${TAG} ${label}`, email: `zz.partner+${TAG}t${label}@example.com`, status: 'active', plan_id: 'plan_free',
    business_hours: {}, vacations: [],
  }).select('*').single();
  if (error) throw error;
  created.tenants.push(t.id);
  return t;
}
async function cookieFor(user) {
  const anon = createClient(URL_, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { data, error } = await anon.auth.signInWithPassword({ email: user.email, password: user.password });
  if (error) throw error;
  const val = `base64-${Buffer.from(JSON.stringify(data.session)).toString('base64url')}`;
  const name = `sb-${REF}-auth-token`;
  if (val.length <= 3180) return `${name}=${val}`;
  return val.match(/.{1,3180}/g).map((p, i) => `${name}.${i}=${p}`).join('; ');
}
const api = async (path, { method = 'GET', body, cookie, raw = false } = {}) => {
  const r = await fetch(`${APP}${path}`, { method, headers: { 'content-type': 'application/json', 'x-forwarded-for': XFF, ...(cookie ? { cookie } : {}) }, body: body !== undefined ? JSON.stringify(body) : undefined });
  if (raw) return r;
  const text = await r.text();
  let json = {}; try { json = JSON.parse(text); } catch { /* */ }
  return { status: r.status, json, text, headers: r.headers };
};
async function sendEvent(type, object, id = `evt_${TAG}_${randomBytes(6).toString('hex')}`) {
  created.events.push(id);
  const payload = JSON.stringify({ id, object: 'event', type, data: { object }, api_version: '2026-10-28', created: Math.floor(Date.now() / 1000) });
  const header = stripe.webhooks.generateTestHeaderString({ payload, secret: WH_SECRET });
  const r = await fetch(`${APP}/api/stripe/webhook`, { method: 'POST', headers: { 'stripe-signature': header, 'content-type': 'application/json' }, body: payload });
  r.eventId = id;
  return r.status;
}
let lastEvt = null;
const send = async (type, obj, id) => { const eid = id || `evt_${TAG}_${randomBytes(6).toString('hex')}`; lastEvt = eid; return sendEvent(type, obj, eid); };
const commsOf = async (filter) => { let q = sb.from('partner_commissions').select('*'); for (const [k, v] of Object.entries(filter)) q = q.eq(k, v); return (await q.order('created_at')).data || []; };
const evStatus = async (id) => (await sb.from('partner_stripe_events').select('*').eq('event_id', id).maybeSingle()).data;

async function stripeSub(tenantId, priceId, { clock = true, pm = 'pm_card_visa', behavior } = {}) {
  let clk = null;
  if (clock) { clk = await stripe.testHelpers.testClocks.create({ frozen_time: Math.floor(Date.now() / 1000) }); created.clocks.push(clk.id); }
  const cust = await stripe.customers.create({ ...(clk ? { test_clock: clk.id } : {}), email: `zz.partner+${TAG}c@example.com`, payment_method: pm, invoice_settings: { default_payment_method: pm }, metadata: { tenant_id: tenantId } });
  created.customers.push(cust.id);
  const sub = await stripe.subscriptions.create({ customer: cust.id, items: [{ price: priceId }], metadata: { tenant_id: tenantId }, ...(behavior ? { payment_behavior: behavior } : {}) });
  return { clock: clk, cust, sub, t: clk?.frozen_time };
}
async function advanceTo(ctx, t) {
  ctx.t = t;
  await stripe.testHelpers.testClocks.advance(ctx.clock.id, { frozen_time: ctx.t });
  for (let i = 0; i < 90; i++) { const c = await stripe.testHelpers.testClocks.retrieve(ctx.clock.id); if (c.status === 'ready') return; await sleep(2000); }
  throw new Error('reloj de prueba sin terminar');
}
async function advance(ctx, days) {
  await advanceTo(ctx, ctx.t + days * 86400);
  await advanceTo(ctx, ctx.t + 86400);
  for (const d of (await stripe.invoices.list({ subscription: ctx.sub.id, status: 'draft', limit: 10 })).data) {
    await stripe.invoices.finalizeInvoice(d.id).catch(() => {});
    await stripe.invoices.pay(d.id).catch(() => {});
  }
}
const paidInvoices = async (subId) => (await stripe.invoices.list({ subscription: subId, status: 'paid', limit: 20 })).data.reverse();

const S = {}; // estado compartido

async function main() {
  await sb.from('platform_settings').upsert({ key: WH_KEY, value: WH_SECRET, updated_at: new Date().toISOString() });
  S.settings0 = (await sb.from('partner_settings').select('config').eq('id', true).single()).data.config;
  const price = (await stripe.prices.list({ lookup_keys: ['r360_pro_eur_month'], active: true, limit: 1 })).data[0];
  ok('0. Precio Stripe r360_pro_eur_month = 1999', price?.unit_amount === 1999, `id=${price?.id}`);

  // ---------- 1. SEGURIDAD REGISTRO ----------
  const u1 = await makeUser('sa', 'super_admin');
  const u2 = await makeUser('pt', 'partner');
  const u3 = await makeUser('nr', null);
  const r1 = (await sb.from('profiles').select('role').eq('id', u1.id).single()).data.role;
  const r2 = (await sb.from('profiles').select('role').eq('id', u2.id).single()).data.role;
  const r3 = (await sb.from('profiles').select('role').eq('id', u3.id).single()).data.role;
  ok('1a. user_metadata role=super_admin → profile tenant_admin', r1 === 'tenant_admin', `rol=${r1}`);
  ok('1b. user_metadata role=partner → profile partner', r2 === 'partner', `rol=${r2}`);
  ok('1c. sin rol → tenant_admin', r3 === 'tenant_admin', `rol=${r3}`);
  for (const u of [u1, u2, u3]) { await sb.auth.admin.deleteUser(u.id); created.users = created.users.filter((x) => x !== u.id); }
  ok('1d. usuarios de prueba borrados', !(await sb.from('profiles').select('id').in('id', [u1.id, u2.id, u3.id])).data.length);

  // ---------- 2. SOLICITUD ----------
  const applyEmail = mkEmail('apply');
  const form = { full_name: `ZZ Partner ${TAG} Solicitante`, email: applyEmail, password: `Pw-${randomBytes(6).toString('hex')}`, promo_description: 'Promocionaré Reserva360 en mi blog de peluquería y en redes sociales.', country: 'España', accept_terms: true, partner_type: 'individual', company: `ZZ Partner ${TAG} SL`, promo_method: 'blog' };
  const ap = await api('/api/partners/apply', { method: 'POST', body: form });
  console.log('   apply →', ap.status, JSON.stringify(ap.json).slice(0, 200));
  let P; // partner A (el solicitante)
  let appliedViaApi = ap.status === 200;
  if (appliedViaApi) {
    P = (await sb.from('partners').select('*').ilike('email', applyEmail).maybeSingle()).data;
    if (P?.user_id) created.users.push(P.user_id);
    const app = P ? (await sb.from('partner_applications').select('*').eq('partner_id', P.id)).data : [];
    ok('2a. apply válido → 200, partners(pending)+partner_applications', P?.status === 'pending' && app.length === 1 && app[0].status === 'pending' && !!P.terms_accepted_at, `status=${P?.status} apps=${app.length}`);
    const prof = P ? (await sb.from('profiles').select('role').eq('id', P.user_id).single()).data : null;
    ok('2a2. el usuario creado por la solicitud tiene rol partner', prof?.role === 'partner', `rol=${prof?.role}`);
    if (P) await sb.auth.admin.updateUserById(P.user_id, { email_confirm: true, password: form.password });
    S.pPass = form.password; S.pEmail = applyEmail;
  } else {
    ok('2a. apply válido → 200 (signUp falló; se usa fallback)', false, `status=${ap.status} ${JSON.stringify(ap.json)}`);
    const u = await makeUser('applyfb', 'partner');
    // fallback: borrar el email "apply" y usar este usuario
    const { data } = await sb.from('partners').insert({ user_id: u.id, status: 'pending', full_name: form.full_name, email: u.email, country: 'España', promo_description: form.promo_description, terms_accepted_at: new Date().toISOString() }).select('*').single();
    await sb.from('partner_applications').insert({ partner_id: data.id, payload: form });
    P = data; S.pPass = u.password; S.pEmail = u.email;
  }
  const empty = await api('/api/partners/apply', { method: 'POST', body: {} });
  ok('2b. apply con cuerpo vacío → 400', empty.status === 400 && empty.json.errors, `status=${empty.status}`);
  const exUser = await makeUser('existing', 'tenant_admin');
  const dup = await api('/api/partners/apply', { method: 'POST', body: { ...form, email: exUser.email } });
  ok('2c. apply con email de profile existente → 409', dup.status === 409, `status=${dup.status}`);
  const honey = await api('/api/partners/apply', { method: 'POST', body: { ...form, company_website: 'http://spam', email: mkEmail('honey') } });
  ok('2d. trampa antispam responde ok sin crear nada', honey.status === 200 && !(await sb.from('partners').select('id').ilike('email', `%${TAG}honey%`)).data.length);

  // ---------- 3. LOGIN ----------
  const lg = await api('/api/partners/login', { method: 'POST', body: { email: S.pEmail, password: S.pPass } });
  const setCookies = lg.headers.getSetCookie?.() || [];
  ok('3a. login partner → 200 y cookies de sesión', lg.status === 200 && lg.json.ok && setCookies.some((c) => c.includes('auth-token')), `status=${lg.status} cookies=${setCookies.length} ${JSON.stringify(lg.json)}`);
  const pCookieLogin = setCookies.map((c) => c.split(';')[0]).join('; ');
  const lgT = await api('/api/partners/login', { method: 'POST', body: { email: exUser.email, password: exUser.password } });
  ok('3b. login con tenant_admin → 403', lgT.status === 403, `status=${lgT.status}`);
  const lgBad = await api('/api/partners/login', { method: 'POST', body: { email: S.pEmail, password: 'incorrecta123' } });
  ok('3c. login con contraseña errónea → 401', lgBad.status === 401);

  // ---------- 4. PARTNER PENDIENTE ----------
  const pCookie = pCookieLogin || (await cookieFor({ email: S.pEmail, password: S.pPass }));
  const me = await api('/api/partners/me', { cookie: pCookie });
  ok('4a. GET /me partner pendiente → 200 status pending (sin admin_notes)', me.status === 200 && me.json.partner?.status === 'pending' && !('admin_notes' in me.json.partner), `status=${me.status}`);
  const sm = await api('/api/partners/summary', { cookie: pCookie });
  ok('4b. GET /summary pendiente → 403', sm.status === 403, `status=${sm.status}`);
  const ref0 = await api('/api/partners/commissions', { cookie: pCookie });
  const pay0 = await api('/api/partners/payouts', { cookie: pCookie });
  ok('4c. commissions/payouts de pendiente → 403', ref0.status === 403 && pay0.status === 403);
  const anon401 = await api('/api/partners/me');
  ok('4d. /me sin sesión → 401', anon401.status === 401);
  const tenCk = await cookieFor(exUser);
  const me403 = await api('/api/partners/me', { cookie: tenCk });
  ok('4e. /me con tenant_admin → 403', me403.status === 403);

  // ---------- 5. SUPER ADMIN ----------
  const saCookie = await cookieFor(SA);
  const rj0 = await api(`/api/admin/partners/partners/${P.id}`, { method: 'PATCH', cookie: saCookie, body: { action: 'reject' } });
  ok('5a. reject sin motivo → 400', rj0.status === 400, `status=${rj0.status}`);
  const adminAsPartner = await api('/api/admin/partners/dashboard', { cookie: pCookie });
  const adminAsTenant = await api('/api/admin/partners/partners', { cookie: tenCk });
  const adminAnon = await api('/api/admin/partners/dashboard');
  ok('5b. partner/tenant_admin llamando a /api/admin/partners/* → 403; sin sesión 401', adminAsPartner.status === 403 && adminAsTenant.status === 403 && adminAnon.status === 401, `${adminAsPartner.status}/${adminAsTenant.status}/${adminAnon.status}`);
  const ap1 = await api(`/api/admin/partners/partners/${P.id}`, { method: 'PATCH', cookie: saCookie, body: { action: 'approve' } });
  P = ap1.json.partner;
  ok('5c. approve → approved + código ^[A-Z0-9]{4,16}$', ap1.status === 200 && P?.status === 'approved' && /^[A-Z0-9]{4,16}$/.test(P?.code || ''), `code=${P?.code}`);
  const appAfter = (await sb.from('partner_applications').select('status').eq('partner_id', P.id)).data[0];
  ok('5d. la solicitud queda approved', appAfter?.status === 'approved');
  const ap2 = await api(`/api/admin/partners/partners/${P.id}`, { method: 'PATCH', cookie: saCookie, body: { action: 'approve' } });
  ok('5e. approve de nuevo → 409', ap2.status === 409);
  // Partner B
  const uB = await makeUser('b', 'partner');
  const B0 = (await sb.from('partners').insert({ user_id: uB.id, status: 'pending', full_name: `ZZ Partner ${TAG} B`, email: uB.email, country: 'España', promo_description: 'Promoción de prueba B', terms_accepted_at: new Date().toISOString() }).select('*').single()).data;
  const apB = await api(`/api/admin/partners/partners/${B0.id}`, { method: 'PATCH', cookie: saCookie, body: { action: 'approve' } });
  const B = apB.json.partner;
  ok('5f. partner B aprobado con código distinto', B?.status === 'approved' && B.code && B.code !== P.code, `B=${B?.code}`);
  const ckB = await cookieFor(uB);
  const pCookieA = await cookieFor({ email: S.pEmail, password: S.pPass });
  S.P = P; S.B = B; S.uB = uB;
  const meA = await api('/api/partners/me', { cookie: pCookieA });
  ok('5g. partner aprobado: /summary 200', (await api('/api/partners/summary', { cookie: pCookieA })).status === 200 && meA.json.partner.code === P.code);
  const adminGet = await api(`/api/admin/partners/partners/${P.id}`, { cookie: saCookie });
  ok('5h. admin GET partners/:id → 200 con effective_terms 20/12', adminGet.status === 200 && adminGet.json.effective_terms?.rate === 20 && adminGet.json.effective_terms?.duration_months === 12, JSON.stringify(adminGet.json.effective_terms));
  const adminList = await api('/api/admin/partners/partners?q=' + TAG, { cookie: saCookie });
  ok('5i. admin listado/ dashboard / audit / settings → 200', adminList.status === 200 && adminList.json.partners.length >= 2
    && (await api('/api/admin/partners/dashboard', { cookie: saCookie })).status === 200 && (await api('/api/admin/partners/audit', { cookie: saCookie })).status === 200
    && (await api('/api/admin/partners/settings', { cookie: saCookie })).status === 200, `n=${adminList.json.partners?.length}`);
  const setBad = await api('/api/admin/partners/settings', { method: 'PUT', cookie: saCookie, body: { commission_rate: 150 } });
  ok('5j. settings PUT con valor inválido → 400', setBad.status === 400);

  // ---------- 6. ATRIBUCIÓN ----------
  const trk = await api('/api/partners/track', { method: 'POST', body: { code: P.code, consent: true, path: '/' } });
  const trkCookie = (trk.headers.getSetCookie?.() || []).find((c) => c.startsWith('r360_ref='));
  ok('6a. track consent:true → ok + attribution_id + cookie r360_ref httpOnly', trk.json.ok && /^[0-9a-f-]{36}$/.test(trk.json.attribution_id || '') && trkCookie && /httponly/i.test(trkCookie), `cookie=${trkCookie?.slice(0, 60)}`);
  const trkN = await api('/api/partners/track', { method: 'POST', body: { code: P.code, consent: false } });
  ok('6b. track consent:false → ok y SIN Set-Cookie', trkN.json.ok && (trkN.headers.getSetCookie?.() || []).length === 0 && !trkN.headers.get('set-cookie'));
  const trkX = await api('/api/partners/track', { method: 'POST', body: { code: 'NOEXISTE99', consent: true } });
  ok('6c. track código inexistente → ok:false', trkX.json.ok === false && !trkX.headers.get('set-cookie'));
  const trkPend = await api('/api/partners/track', { method: 'POST', body: { code: B0.code || 'ZZZZZZ', consent: true } });
  const trkB = await api('/api/partners/track', { method: 'POST', body: { code: B.code, consent: false } });
  const attA = trk.json.attribution_id; const attB = trkB.json.attribution_id;
  S.attA = attA; S.attB = attB;

  const cu1 = await makeUser('cust1', 'tenant_admin', { meta: { r360_ref: attA } });
  const T1 = await makeTenant('1');
  const ref1 = await attributeTenant(sb, { user: cu1.user, tenant: T1, cookieRef: null });
  const R1 = (await sb.from('partner_referrals').select('*').eq('tenant_id', T1.id).maybeSingle()).data;
  ok('6d. attributeTenant → partner_referrals con terms_snapshot rate 20 / 12 meses', R1 && R1.partner_id === P.id && Number(R1.terms_snapshot.rate) === 20 && Number(R1.terms_snapshot.duration_months) === 12 && R1.source === 'signup_metadata', JSON.stringify(R1?.terms_snapshot));
  // segunda llamada con otro partner → no reasigna
  const cu1b = { ...cu1.user, user_metadata: { r360_ref: attB } };
  await attributeTenant(sb, { user: cu1b, tenant: T1, cookieRef: attB });
  const R1b = (await sb.from('partner_referrals').select('partner_id').eq('tenant_id', T1.id)).data;
  ok('6e. segunda atribución (otro partner) → no reasigna', R1b.length === 1 && R1b[0].partner_id === P.id);
  // autorreferido
  const Tself = await makeTenant('self');
  const selfRes = await attributeTenant(sb, { user: { id: P.user_id, email: P.email, user_metadata: { r360_ref: attA } }, tenant: Tself });
  const Tself2 = await makeTenant('self2');
  const selfRes2 = await attributeTenant(sb, { user: { id: randomBytes(16).toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12}).*/, '$1-$2-$3-$4-$5'), email: P.email.toUpperCase(), user_metadata: { r360_ref: attA } }, tenant: Tself2 });
  const selfRows = (await sb.from('partner_referrals').select('id').in('tenant_id', [Tself.id, Tself2.id])).data;
  ok('6f. autorreferido (mismo usuario / mismo email) → no crea referido', !selfRes && !selfRes2 && selfRows.length === 0);
  // cookie como fuente
  const T2 = await makeTenant('2'); const cu2 = await makeUser('cust2', 'tenant_admin');
  await attributeTenant(sb, { user: cu2.user, tenant: T2, cookieRef: attA });
  const R2 = (await sb.from('partner_referrals').select('*').eq('tenant_id', T2.id).maybeSingle()).data;
  ok('6g. atribución por cookie (sin metadatos) → source cookie', R2?.source === 'cookie' && R2.partner_id === P.id);
  const T3 = await makeTenant('3'); const cu3 = await makeUser('cust3', 'tenant_admin');
  await attributeTenant(sb, { user: cu3.user, tenant: T3, cookieRef: attA });
  const T5 = await makeTenant('5'); const cu5 = await makeUser('cust5', 'tenant_admin');
  await attributeTenant(sb, { user: cu5.user, tenant: T5, cookieRef: attB });
  const T6 = await makeTenant('6'); const cu6 = await makeUser('cust6', 'tenant_admin');
  await attributeTenant(sb, { user: cu6.user, tenant: T6, cookieRef: 'no-es-un-uuid' });
  ok('6h. ref no UUID → ignorado', !(await sb.from('partner_referrals').select('id').eq('tenant_id', T6.id)).data.length);
  // aislamiento A vs B
  const refsA = await api('/api/partners/referrals', { cookie: pCookieA });
  const refsB = await api('/api/partners/referrals', { cookie: ckB });
  ok('6i. aislamiento: A ve 3 referidos, B ve 1 (anónimos CLI-xxxx)', refsA.json.referrals?.length === 3 && refsB.json.referrals?.length === 1 && refsA.json.referrals.every((r) => /^CLI-/.test(r.client)) && !JSON.stringify(refsA.json).includes(T5.id), `A=${refsA.json.referrals?.length} B=${refsB.json.referrals?.length}`);
  S.T = { T1, T2, T3, T5 };

  // ---------- 7. COMISIÓN REAL ----------
  const a = await stripeSub(T1.id, price.id);
  await sb.from('tenants').update({ stripe_customer_id: a.cust.id }).eq('id', T1.id);
  S.a = a;
  const inv1 = (await paidInvoices(a.sub.id))[0];
  ok('7a. factura de prueba pagada 1999', inv1?.amount_paid === 1999, `amount=${inv1?.amount_paid} status=${inv1?.status} tax=${inv1?.total_taxes?.length ?? inv1?.tax}`);
  const e1 = await send('invoice.paid', inv1); const e1id = lastEvt;
  const c1 = await commsOf({ referral_id: R1.id });
  const k1 = c1.find((c) => c.source_key === `inv:${inv1.id}`);
  const paidAt = inv1.status_transitions?.paid_at * 1000;
  ok('7b. invoice.paid firmado → comisión inv:<id> base 1999, 400 €c, pending', e1 === 200 && k1 && k1.base_cents === 1999 && k1.amount_cents === 400 && k1.status === 'pending' && k1.kind === 'commission' && Number(k1.rate) === 20, JSON.stringify(k1 && { b: k1.base_cents, a: k1.amount_cents, s: k1.status, plan: k1.plan_id, int: k1.billing_interval, pi: k1.stripe_payment_intent }));
  const holdDays = k1 ? (new Date(k1.hold_until).getTime() - paidAt) / 86400000 : null;
  ok('7c. hold_until ≈ pago + 30 días', holdDays != null && Math.abs(holdDays - 30) < 0.1, `dias=${holdDays}`);
  ok('7d. plan_id plan_pro, interval month, PI/charge informados', k1?.plan_id === 'plan_pro' && k1?.billing_interval === 'month' && !!k1?.stripe_payment_intent, `plan=${k1?.plan_id} pi=${k1?.stripe_payment_intent} ch=${k1?.stripe_charge_id}`);
  const evs = await evStatus(e1id);
  ok('7e. partner_stripe_events processed', evs?.status === 'processed', JSON.stringify(evs && { s: evs.status, r: evs.result, e: evs.error }));
  const R1x = (await sb.from('partner_referrals').select('*').eq('id', R1.id).single()).data;
  ok('7f. referido → active, months_used 1, first_paid_at', R1x.status === 'active' && Number(R1x.months_used) === 1 && !!R1x.first_paid_at);
  // reenvío del mismo evento y otro evento con la misma factura
  const eDup = await sendEvent('invoice.paid', inv1, e1id);
  const eDup2 = await sendEvent('invoice.paid', inv1);
  const c1b = (await commsOf({ referral_id: R1.id })).filter((c) => c.kind === 'commission');
  ok('7g. mismo evento y otro evento con la misma factura → 1 sola comisión', eDup === 200 && eDup2 === 200 && c1b.length === 1);
  const R1y = (await sb.from('partner_referrals').select('months_used').eq('id', R1.id).single()).data;
  ok('7h. months_used no se duplica (1)', Number(R1y.months_used) === 1);
  // Panel del partner
  const sumA = await api('/api/partners/summary', { cookie: pCookieA });
  const cmA = await api('/api/partners/commissions', { cookie: pCookieA });
  ok('7i. /summary y /commissions del partner reflejan la comisión (pending 400)', sumA.json.balances?.pending === 400 && cmA.json.commissions?.length === 1 && cmA.json.commissions[0].amount_cents === 400 && !('tenant_id' in cmA.json.commissions[0]), JSON.stringify(sumA.json.balances));
  const cmB = await api('/api/partners/commissions', { cookie: ckB });
  ok('7j. B no ve comisiones de A', cmB.json.commissions?.length === 0);

  // ---------- 9 (antes de renovaciones). PAGO FALLIDO / 0 € ----------
  const f = await stripeSub(T3.id, price.id, { clock: false, pm: 'pm_card_chargeCustomerFail', behavior: 'allow_incomplete' }).catch((e) => ({ err: e }));
  if (f.err) { ok('9a. suscripción con tarjeta fallida creada', false, f.err.message); } else {
    await sb.from('tenants').update({ stripe_customer_id: f.cust.id }).eq('id', T3.id);
    const failedInv = await stripe.invoices.retrieve(f.sub.latest_invoice);
    const R3 = (await sb.from('partner_referrals').select('id').eq('tenant_id', T3.id).single()).data;
    const s1 = await send('invoice.payment_failed', failedInv);
    const s2 = await send('invoice.paid', failedInv); const e2id = lastEvt; // objeto sin cobrar entregado como "paid": debe ignorarse
    ok('9a. invoice.payment_failed / factura sin cobrar (open, amount_paid 0) → sin comisión', s1 === 200 && s2 === 200 && failedInv.amount_paid === 0 && (await commsOf({ referral_id: R3.id })).length === 0, `inv.status=${failedInv.status} paid=${failedInv.amount_paid} evento=${(await evStatus(e2id))?.status}`);
    // factura de 0 €
    const zero = await stripe.invoices.create({ customer: f.cust.id, auto_advance: false });
    const zf = await stripe.invoices.finalizeInvoice(zero.id);
    await send('invoice.paid', zf); const ze = lastEvt;
    ok('9b. factura de 0 € (paid) → sin comisión', zf.amount_paid === 0 && (await commsOf({ referral_id: R3.id })).length === 0, `status=${zf.status} evento=${(await evStatus(ze))?.status}/${JSON.stringify((await evStatus(ze))?.result)}`);
    // y que si fuera factura pagada con status "open" pero amount>0 manual tampoco
    const forged = { ...zf, status: 'open', amount_paid: 1999 };
    await send('invoice.paid', forged);
    ok('9c. objeto de factura no "paid" → sin comisión', (await commsOf({ referral_id: R3.id })).length === 0);
  }

  // ---------- 8. RENOVACIONES Y FIN DE 12 MESES ----------
  await sb.from('partner_referrals').update({ months_used: 11 }).eq('id', R1.id);
  await advance(a, 32);
  const paid2 = await paidInvoices(a.sub.id);
  console.log('   facturas pagadas T1:', paid2.map((i) => `${i.billing_reason}:${i.amount_paid}`).join(','));
  for (const i of paid2.filter((x) => x.id !== inv1.id)) await send('invoice.paid', i);
  const R1c = (await sb.from('partner_referrals').select('*').eq('id', R1.id).single()).data;
  const k12 = (await commsOf({ referral_id: R1.id })).filter((c) => c.kind === 'commission');
  ok('8a. la 12.ª factura crea comisión y el referido pasa a completed', k12.length === 2 && R1c.status === 'completed' && Number(R1c.months_used) === 12, `n=${k12.length} status=${R1c.status} meses=${R1c.months_used}`);
  await advance(a, 31);
  const paid3 = await paidInvoices(a.sub.id);
  const new3 = paid3.filter((i) => !paid2.some((p) => p.id === i.id));
  const st13 = [];
  for (const i of new3) { await send('invoice.paid', i); st13.push((await evStatus(lastEvt))?.result?.reason || (await evStatus(lastEvt))?.status); }
  const k13 = (await commsOf({ referral_id: R1.id })).filter((c) => c.kind === 'commission');
  ok('8b. la 13.ª factura NO crea comisión (months_exhausted)', new3.length >= 1 && k13.length === 2, `nuevas=${new3.length} razones=${st13.join(',')}`);

  // ---------- 10. REEMBOLSOS (T2) ----------
  const b2 = await stripeSub(T2.id, price.id);
  const inv2 = (await paidInvoices(b2.sub.id))[0];
  await send('invoice.paid', inv2);
  const R2r = (await sb.from('partner_referrals').select('*').eq('tenant_id', T2.id).single()).data;
  const k2 = (await commsOf({ referral_id: R2r.id }))[0];
  ok('10a. comisión de T2 creada (400)', k2?.amount_cents === 400, `k2=${k2?.amount_cents}`);
  const ch = (await stripe.charges.list({ customer: b2.cust.id, limit: 5 })).data[0];
  await stripe.refunds.create({ charge: ch.id, amount: 500 });
  const ch1 = await stripe.charges.retrieve(ch.id);
  const rf1 = await send('charge.refunded', ch1); const rf1id = lastEvt;
  let cm = await commsOf({ referral_id: R2r.id });
  const rev1 = cm.filter((c) => c.kind === 'reversal');
  ok('10b. reembolso parcial 5 € → reversal proporcional round(400*500/1999)=-100', rf1 === 200 && rev1.length === 1 && rev1[0].amount_cents === -Math.round(400 * 500 / 1999), JSON.stringify(rev1.map((r) => [r.amount_cents, r.status, r.source_key])));
  await sendEvent('charge.refunded', ch1, rf1id); await send('charge.refunded', ch1);
  cm = await commsOf({ referral_id: R2r.id });
  ok('10c. repetir el evento (mismo y distinto id) → sin duplicar reverso', cm.filter((c) => c.kind === 'reversal').length === 1);
  await stripe.refunds.create({ charge: ch.id, amount: 1999 - 500 });
  const ch2 = await stripe.charges.retrieve(ch.id);
  await send('charge.refunded', ch2);
  cm = await commsOf({ referral_id: R2r.id });
  const revs = cm.filter((c) => c.kind === 'reversal');
  const totRev = revs.reduce((s, r) => s + r.amount_cents, 0);
  ok('10d. reembolso total posterior → reversos suman -400 (total comisión)', ch2.amount_refunded === 1999 && totRev === -400 && revs.length === 2, JSON.stringify(revs.map((r) => [r.amount_cents, r.status])));
  const netCounted = cm.filter((c) => !['rejected', 'reversed'].includes(c.status)).reduce((s, c) => s + c.amount_cents, 0);
  ok('10e. saldo neto del partner por esa factura tras reembolso total = 0', netCounted === 0, `neto=${netCounted} estados=${JSON.stringify(cm.map((c) => [c.kind, c.amount_cents, c.status]))}`);
  // 10f. misma secuencia con la comisión ya 'approved'
  const TZ = await makeTenant('z'); const cuZ = await makeUser('custZ', 'tenant_admin');
  await attributeTenant(sb, { user: cuZ.user, tenant: TZ, cookieRef: attA });
  const bZ = await stripeSub(TZ.id, price.id);
  const invZ = (await paidInvoices(bZ.sub.id))[0];
  await send('invoice.paid', invZ);
  const RZ = (await sb.from('partner_referrals').select('*').eq('tenant_id', TZ.id).single()).data;
  const kZ = (await commsOf({ referral_id: RZ.id }))[0];
  await sb.from('partner_commissions').update({ status: 'approved', approved_at: new Date().toISOString() }).eq('id', kZ.id);
  const chZ = (await stripe.charges.list({ customer: bZ.cust.id, limit: 5 })).data[0];
  await stripe.refunds.create({ charge: chZ.id, amount: 500 });
  await send('charge.refunded', await stripe.charges.retrieve(chZ.id));
  await stripe.refunds.create({ charge: chZ.id, amount: 1999 - 500 });
  await send('charge.refunded', await stripe.charges.retrieve(chZ.id));
  const cmZ = await commsOf({ referral_id: RZ.id });
  const revZ = cmZ.filter((c) => c.kind === 'reversal');
  const netZ = cmZ.filter((c) => !['rejected', 'reversed'].includes(c.status)).reduce((s, c) => s + c.amount_cents, 0);
  ok('10f. comisión approved: parcial+total → 2 reversos approved, suma -400, neto 0', kZ?.amount_cents === 400 && revZ.length === 2 && revZ.reduce((s, r) => s + r.amount_cents, 0) === -400 && revZ.every((r) => r.status === 'approved') && netZ === 0, `neto=${netZ} estados=${JSON.stringify(cmZ.map((c) => [c.kind, c.amount_cents, c.status]))}`);
  const R2after = (await sb.from('partner_referrals').select('months_used').eq('id', R2r.id).single()).data;
  console.log('   months_used tras reembolso total T2:', R2after.months_used);

  // ---------- 11. CANCELACIÓN ----------
  const canceled = await stripe.subscriptions.cancel(b2.sub.id);
  await send('customer.subscription.deleted', canceled);
  const R2c = (await sb.from('partner_referrals').select('status').eq('tenant_id', T2.id).single()).data;
  ok('11. customer.subscription.deleted → referral cancelled', R2c.status === 'cancelled', `status=${R2c.status}`);

  // ---------- 14. CRON (antes de test 12 que cambia snapshot) ----------
  const cr0 = await api('/api/cron/partners');
  ok('14a. cron sin auth → 401', cr0.status === 401);
  const cr1 = await api('/api/cron/partners', { cookie: undefined });
  const crBad = await fetch(`${APP}/api/cron/partners`, { headers: { authorization: 'Bearer incorrecto' } });
  ok('14b. cron con Bearer erróneo → 401', crBad.status === 401);
  await sb.from('partner_commissions').update({ hold_until: new Date(Date.now() - 86400000).toISOString() }).eq('id', k1.id);
  const cr = await fetch(`${APP}/api/cron/partners`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
  const crj = await cr.json().catch(() => ({}));
  const k1after = (await sb.from('partner_commissions').select('status, approved_at').eq('id', k1.id).single()).data;
  ok('14c. cron con Bearer CRON_SECRET → 200 y aprueba pendientes vencidas', cr.status === 200 && k1after.status === 'approved' && !!k1after.approved_at, `${cr.status} ${JSON.stringify(crj)}`);
  const kAfterCron = (await commsOf({ referral_id: R1.id })).filter((c) => c.kind === 'commission');
  ok('14d. conciliación del cron no duplica ni crea comisiones extra (T1 sigue en 2)', kAfterCron.length === 2, `n=${kAfterCron.length}`);
  const cr2 = await fetch(`${APP}/api/cron/partners`, { headers: { authorization: `Bearer ${process.env.WEBHOOK_CRON_SECRET}` } });
  ok('14e. cron con WEBHOOK_CRON_SECRET → 200', cr2.status === 200);

  // ---------- 12. COMISIÓN INDIVIDUAL ----------
  const putBad = await api(`/api/admin/partners/partners/${P.id}`, { method: 'PUT', cookie: saCookie, body: { custom_terms: { rate: 150, duration_months: 6 } } });
  ok('12a. custom_terms inválidos → 400', putBad.status === 400);
  const put1 = await api(`/api/admin/partners/partners/${P.id}`, { method: 'PUT', cookie: saCookie, body: { custom_terms: { rate: 25, duration_months: 6 } } });
  ok('12b. PUT custom_terms {25,6} → 200, applied_to_existing 0', put1.status === 200 && put1.json.applied_to_existing === 0 && put1.json.partner.custom_terms.rate === 25);
  const T7 = await makeTenant('7'); const cu7 = await makeUser('cust7', 'tenant_admin');
  await attributeTenant(sb, { user: cu7.user, tenant: T7, cookieRef: attA });
  const R7 = (await sb.from('partner_referrals').select('*').eq('tenant_id', T7.id).single()).data;
  const R1d = (await sb.from('partner_referrals').select('terms_snapshot').eq('id', R1.id).single()).data;
  ok('12c. nuevo referido usa 25/6; los existentes NO cambian', Number(R7.terms_snapshot.rate) === 25 && Number(R7.terms_snapshot.duration_months) === 6 && Number(R1d.terms_snapshot.rate) === 20 && Number(R1d.terms_snapshot.duration_months) === 12, JSON.stringify([R7.terms_snapshot, R1d.terms_snapshot]));
  const put2 = await api(`/api/admin/partners/partners/${P.id}`, { method: 'PUT', cookie: saCookie, body: { custom_terms: { rate: 25, duration_months: 6 }, apply_to_existing: true } });
  const R1e = (await sb.from('partner_referrals').select('terms_snapshot').eq('id', R1.id).single()).data;
  const { data: auds } = await sb.from('partner_audit_logs').select('action, entity_id').eq('action', 'referral.terms_reassigned').eq('entity_id', R1.id);
  ok('12d. apply_to_existing:true → existentes pasan a 25/6 y queda en partner_audit_logs', put2.status === 200 && put2.json.applied_to_existing >= 3 && Number(R1e.terms_snapshot.rate) === 25 && auds.length >= 1, `applied=${put2.json.applied_to_existing} audit=${auds?.length}`);
  // comisión con 25 % en una factura nueva de T7 (mensual)
  const c7 = await stripeSub(T7.id, price.id);
  const inv7 = (await paidInvoices(c7.sub.id))[0];
  await send('invoice.paid', inv7);
  const k7 = (await commsOf({ referral_id: R7.id }))[0];
  ok('12e. comisión del referido con 25 % = round(1999*0.25)=500', k7?.amount_cents === Math.round(1999 * 0.25) && Number(k7.rate) === 25, `amount=${k7?.amount_cents}`);
  await api(`/api/admin/partners/partners/${P.id}`, { method: 'PUT', cookie: saCookie, body: { custom_terms: null } });

  // ---------- 13. RETIRADA (partner B) ----------
  const RB = (await sb.from('partner_referrals').select('*').eq('tenant_id', T5.id).single()).data;
  const mkc = async (n, cents, status = 'approved') => (await sb.from('partner_commissions').insert({ partner_id: B.id, referral_id: RB.id, tenant_id: T5.id, kind: 'commission', source_key: `zz:${TAG}:${n}`, base_cents: cents * 5, rate: 20, months_counted: 1, amount_cents: cents, status, hold_until: new Date(Date.now() - 86400000).toISOString(), approved_at: new Date().toISOString(), concept: 'ZZ prueba' }).select('*').single()).data;
  const cB1 = await mkc(1, 3500); const cB2 = await mkc(2, 3000);
  const req0 = await api('/api/partners/payouts/request', { method: 'POST', cookie: ckB, body: {} });
  ok('13a. sin datos fiscales → 400 con "missing"', req0.status === 400 && Array.isArray(req0.json.missing) && req0.json.missing.length >= 4, `status=${req0.status} missing=${JSON.stringify(req0.json.missing)}`);
  const badIban = await api('/api/partners/profile', { method: 'PUT', cookie: ckB, body: { payout_details: { iban: 'XX' } } });
  ok('13b. IBAN no válido → 400', badIban.status === 400);
  const prof = await api('/api/partners/profile', { method: 'PUT', cookie: ckB, body: { tax_name: 'ZZ Partner B SL', tax_id: 'B12345678', tax_address: 'Calle Falsa 123, Madrid', country: 'España', payout_method: 'bank_transfer', payout_details: { iban: 'ES91 2100 0418 4502 0005 1332', holder: 'ZZ Partner B' } } });
  ok('13c. PUT /profile → 200 y missing_for_payout vacío', prof.status === 200 && prof.json.missing_for_payout.length === 0, JSON.stringify(prof.json.missing_for_payout));
  const rq1 = await api('/api/partners/payouts/request', { method: 'POST', cookie: ckB, body: {} });
  ok('13d. solicitud con datos → 200 importe 6500', rq1.status === 200 && rq1.json.amount_cents === 6500, JSON.stringify(rq1.json));
  const rq2 = await api('/api/partners/payouts/request', { method: 'POST', cookie: ckB, body: {} });
  ok('13e. segunda solicitud → 409 reason open_request_exists', rq2.status === 409 && rq2.json.reason === 'open_request_exists', `${rq2.status} ${rq2.json.reason}`);
  const paysB = await api('/api/partners/payouts', { cookie: ckB });
  ok('13f. /payouts: in_request 6500, available 0, open_request', paysB.json.balances?.in_request === 6500 && paysB.json.balances?.available === 0 && paysB.json.balances?.open_request?.id === rq1.json.request_id, JSON.stringify(paysB.json.balances));
  const adminPayList = await api('/api/admin/partners/payouts?partner=' + B.id, { cookie: saCookie });
  ok('13g. admin ve la solicitud', adminPayList.json.requests?.some((r) => r.id === rq1.json.request_id && r.status === 'requested'));
  const paidEarly = await api(`/api/admin/partners/payouts/${rq1.json.request_id}`, { method: 'POST', cookie: saCookie, body: { action: 'paid', reference: 'X' } });
  ok('13h. marcar pagada sin aprobar → 409', paidEarly.status === 409);
  const apr = await api(`/api/admin/partners/payouts/${rq1.json.request_id}`, { method: 'POST', cookie: saCookie, body: { action: 'approve' } });
  const paidNoRef = await api(`/api/admin/partners/payouts/${rq1.json.request_id}`, { method: 'POST', cookie: saCookie, body: { action: 'paid' } });
  ok('13i. approve → 200; paid sin referencia → 400', apr.status === 200 && paidNoRef.status === 400, `${apr.status}/${paidNoRef.status}`);
  const paidOk = await api(`/api/admin/partners/payouts/${rq1.json.request_id}`, { method: 'POST', cookie: saCookie, body: { action: 'paid', reference: `ZZ-TRF-${TAG}`, method: 'bank_transfer' } });
  const payoutRow = (await sb.from('partner_payouts').select('*').eq('request_id', rq1.json.request_id).maybeSingle()).data;
  const cAfter = (await sb.from('partner_commissions').select('status').in('id', [cB1.id, cB2.id])).data;
  ok('13j. paid con referencia → partner_payouts creado y comisiones paid', paidOk.status === 200 && payoutRow?.amount_cents === 6500 && payoutRow.reference === `ZZ-TRF-${TAG}` && cAfter.every((c) => c.status === 'paid'), JSON.stringify([payoutRow?.amount_cents, cAfter]));
  const paysB2 = await api('/api/partners/payouts', { cookie: ckB });
  ok('13k. balances tras pago: paid 6500, available 0, 1 payout, sin solicitud abierta', paysB2.json.balances?.paid === 6500 && paysB2.json.balances?.available === 0 && paysB2.json.payouts?.length === 1 && !paysB2.json.balances?.open_request, JSON.stringify(paysB2.json.balances));
  const paidAgain = await api(`/api/admin/partners/payouts/${rq1.json.request_id}`, { method: 'POST', cookie: saCookie, body: { action: 'paid', reference: 'otra' } });
  ok('13l. volver a marcar pagada → 409 (no duplica pago)', paidAgain.status === 409);
  const cB3 = await mkc(3, 3000);
  const rqLow = await api('/api/partners/payouts/request', { method: 'POST', cookie: ckB, body: {} });
  ok('13m. por debajo de 50 € → 409', rqLow.status === 409 && rqLow.json.reason === 'below_minimum', `${rqLow.status} ${rqLow.json.reason}`);
  // rechazo y ajuste manual de comisión
  const rjNo = await api(`/api/admin/partners/commissions/${cB3.id}`, { method: 'POST', cookie: saCookie, body: { action: 'reject' } });
  const adj = await api(`/api/admin/partners/commissions/${cB3.id}`, { method: 'POST', cookie: saCookie, body: { action: 'adjust', amount_eur: 25, reason: 'Ajuste de prueba' } });
  const rjOk = await api(`/api/admin/partners/commissions/${cB3.id}`, { method: 'POST', cookie: saCookie, body: { action: 'reject', reason: 'Prueba' } });
  const cB3x = (await sb.from('partner_commissions').select('status').eq('id', cB3.id).single()).data;
  const adjRow = (await sb.from('partner_commissions').select('*').eq('related_commission_id', cB3.id).eq('kind', 'adjustment')).data;
  ok('13n. admin: reject sin motivo 400; adjust +25 € crea ajuste approved; reject con motivo OK', rjNo.status === 400 && adj.status === 200 && adjRow.length === 1 && adjRow[0].amount_cents === 2500 && rjOk.status === 200 && cB3x.status === 'rejected', `${rjNo.status}/${adj.status}/${rjOk.status}`);
  const rqAdj = await api('/api/partners/payouts/request', { method: 'POST', cookie: ckB, body: {} });
  ok('13o. ajuste de 25 € aprobado NO alcanza mínimo 50 € → 409', rqAdj.status === 409);

  // ---------- Materiales ----------
  const cr1c = await api('/api/admin/partners/creatives', { method: 'POST', cookie: saCookie, body: { title: `ZZ Partner ${TAG} banner`, kind: 'link', url: 'https://reserva360.example.com/x', description: 'prueba' } });
  if (cr1c.json.creative?.id) created.creatives.push(cr1c.json.creative.id);
  const crList = await api('/api/partners/creatives', { cookie: ckB });
  const crUpd = await api(`/api/admin/partners/creatives/${cr1c.json.creative?.id}`, { method: 'PUT', cookie: saCookie, body: { title: `ZZ Partner ${TAG} banner2`, kind: 'link', active: false } });
  const crList2 = await api('/api/partners/creatives', { cookie: ckB });
  const crDel = await api(`/api/admin/partners/creatives/${cr1c.json.creative?.id}`, { method: 'DELETE', cookie: saCookie });
  ok('M. creatives CRUD: partner lo ve activo, no al desactivar; DELETE ok', cr1c.status === 200 && crList.json.creatives.some((c) => c.id === cr1c.json.creative.id) && crUpd.status === 200 && !crList2.json.creatives.some((c) => c.id === cr1c.json.creative.id) && crDel.status === 200);
  const crBadKind = await api('/api/admin/partners/creatives', { method: 'POST', cookie: saCookie, body: { title: 'x', kind: 'hack' } });
  ok('M2. creative con tipo inválido → 400', crBadKind.status === 400);

  // ---------- Otras acciones admin de estado ----------
  const susp = await api(`/api/admin/partners/partners/${B.id}`, { method: 'PATCH', cookie: saCookie, body: { action: 'suspend' } });
  const susp2 = await api(`/api/admin/partners/partners/${B.id}`, { method: 'PATCH', cookie: saCookie, body: { action: 'suspend', reason: 'Prueba' } });
  const trkSusp = await api('/api/partners/track', { method: 'POST', body: { code: B.code, consent: false } });
  const sumSusp = await api('/api/partners/summary', { cookie: ckB });
  const reqSusp = await api('/api/partners/payouts/request', { method: 'POST', cookie: ckB, body: {} });
  const react = await api(`/api/admin/partners/partners/${B.id}`, { method: 'PATCH', cookie: saCookie, body: { action: 'reactivate' } });
  ok('S. suspend sin motivo 400; suspend OK; suspendido: track ok:false, summary GET permitido, request 403; reactivate OK', susp.status === 400 && susp2.status === 200 && trkSusp.json.ok === false && sumSusp.status === 200 && reqSusp.status === 403 && react.status === 200, `${susp.status}/${susp2.status}/${trkSusp.json.ok}/${sumSusp.status}/${reqSusp.status}/${react.status}`);
  const del = await api(`/api/admin/partners/partners/${B.id}`, { method: 'PATCH', cookie: saCookie, body: { action: 'delete', reason: 'prueba' } });
  const meDel = await api('/api/partners/me', { cookie: ckB });
  const rest = await api(`/api/admin/partners/partners/${B.id}`, { method: 'PATCH', cookie: saCookie, body: { action: 'restore' } });
  ok('S2. delete (soft) → partner ya no accede (404); restore OK', del.status === 200 && meDel.status === 404 && rest.status === 200);

  // ---------- 15. EXPORT / PÁGINAS ----------
  for (const t of ['partners', 'referrals', 'commissions', 'payouts', 'by_partner', 'by_period', 'conversions']) {
    const r = await api(`/api/admin/partners/export/${t}`, { cookie: saCookie, raw: true });
    const text = await r.text();
    ok(`15. export CSV ${t} → 200 text/csv`, r.status === 200 && (r.headers.get('content-type') || '').includes('text/csv') && text.length > 5, `${r.status} ${r.headers.get('content-type')} len=${text.length}`);
  }
  const exBad = await api('/api/admin/partners/export/xx', { cookie: saCookie });
  ok('15b. export tipo inválido → 400; partner no puede exportar (403)', exBad.status === 400 && (await api('/api/admin/partners/export/partners', { cookie: ckB })).status === 403);
  const pg1 = await fetch(`${APP}/partners`); const t1 = await pg1.text();
  const pg2 = await fetch(`${APP}/partners/panel`);
  ok('15c. GET /partners → 200 con "Reserva360 Partners"; /partners/panel → 200', pg1.status === 200 && t1.includes('Reserva360 Partners') && pg2.status === 200, `${pg1.status}/${pg2.status}`);

  // ---------- 16. regresión webhook ----------
  const regr = await sendEvent('customer.subscription.updated', await stripe.subscriptions.retrieve(c7.sub.id));
  const regr2 = await sendEvent('account.updated', { id: 'acct_zz_inexistente', charges_enabled: false, details_submitted: false });
  ok('16a. webhook normal sigue respondiendo 200', regr === 200 && regr2 === 200);
  const badSig = await fetch(`${APP}/api/stripe/webhook`, { method: 'POST', headers: { 'stripe-signature': 't=1,v1=abc', 'content-type': 'application/json' }, body: '{}' });
  ok('16b. firma inválida → 400', badSig.status === 400);
}

async function cleanup() {
  console.log('\nLimpiando datos de prueba…');
  const log = async (label, p) => { const { error } = await p; if (error) console.log(`  ! ${label}: ${error.message}`); };
  try {
    const { data: ps } = await sb.from('partners').select('id, user_id').or(created.emails.map((e) => `email.eq.${e}`).join(','));
    const pids = (ps || []).map((p) => p.id);
    for (const p of ps || []) if (!created.users.includes(p.user_id)) created.users.push(p.user_id);
    if (pids.length) {
      await log('adjust/reversal link', sb.from('partner_commissions').update({ related_commission_id: null }).in('partner_id', pids));
      await log('commissions', sb.from('partner_commissions').delete().in('partner_id', pids));
      await log('payouts', sb.from('partner_payouts').delete().in('partner_id', pids));
      await log('payout_requests', sb.from('partner_payout_requests').delete().in('partner_id', pids));
      await log('referrals', sb.from('partner_referrals').delete().in('partner_id', pids));
      await log('attributions', sb.from('partner_attributions').delete().in('partner_id', pids));
      await log('applications', sb.from('partner_applications').delete().in('partner_id', pids));
      await log('partners', sb.from('partners').delete().in('id', pids));
    }
    if (created.creatives.length) await log('creatives', sb.from('partner_creatives').delete().in('id', created.creatives));
  } catch (e) { console.log('  ! partner cleanup', e.message); }
  for (const c of created.clocks) await stripe.testHelpers.testClocks.del(c).catch(() => {});
  for (const c of created.customers) await stripe.customers.del(c).catch(() => {});
  if (created.tenants.length) {
    await sb.from('profiles').update({ tenant_id: null }).in('tenant_id', created.tenants);
    for (const tb of ['founder_benefit_cycles', 'founder_benefits', 'activity_log', 'appointments', 'services', 'employees', 'clients']) await sb.from(tb).delete().in('tenant_id', created.tenants);
    for (const t of created.tenants) { const { error } = await sb.from('tenants').delete().eq('id', t); if (error) console.log('  ! tenant', t, error.message); }
  }
  for (const u of created.users) await sb.auth.admin.deleteUser(u).catch((e) => console.log('  ! user', e.message));
  if (created.events.length) { await sb.from('stripe_events').delete().in('id', created.events); await sb.from('partner_stripe_events').delete().in('event_id', created.events); }
  await sb.from('platform_settings').delete().eq('key', WH_KEY);
  // settings sin cambios
  const now = (await sb.from('partner_settings').select('config').eq('id', true).single()).data?.config;
  console.log('partner_settings intactos:', JSON.stringify(now) === JSON.stringify(S.settings0));
  const left = await sb.from('partners').select('id').ilike('email', `%${TAG}%`);
  const leftT = await sb.from('tenants').select('id').like('slug', `${TAG}-%`);
  const leftU = await sb.from('profiles').select('id').ilike('email', `%${TAG}%`);
  console.log(`Restos: partners=${left.data?.length} tenants=${leftT.data?.length} profiles=${leftU.data?.length}`);
  console.log('Limpieza terminada');
}

try { await main(); } catch (e) { console.error('ERROR', e); results.push({ name: 'ejecución', pass: false }); } finally {
  await cleanup();
  const passed = results.filter((r) => r.pass).length;
  console.log(`\nRESULTADO: ${passed}/${results.length} pruebas superadas`);
  console.log('FALLOS:', results.filter((r) => !r.pass).map((r) => r.name).join(' | '));
}
