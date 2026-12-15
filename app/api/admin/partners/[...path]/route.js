// API de Super Admin para Reserva360 Partners. Todas las acciones se validan aquí y quedan auditadas.
import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getStripe, isStripeConfigured } from '@/lib/stripe';
import {
  requireSuperAdmin, getSettings, audit, generateCode, effectiveTerms, balances, payoutReadiness, reconcile, toCsv, clientRef, PARTNER_STATUSES,
} from '@/lib/partners/server';

export const dynamic = 'force-dynamic';
const json = (d, s = 200) => NextResponse.json(d, { status: s });
const str = (v, n = 300) => (v == null ? '' : String(v).trim().slice(0, n));
const eur = (c) => (Number(c || 0) / 100).toFixed(2).replace('.', ',');
const inRange = (d, from, to) => (!from || d >= from) && (!to || d <= `${to}T23:59:59`);

const TRANSITIONS = {
  approve: { from: ['pending', 'info_requested', 'rejected'], to: 'approved' },
  reject: { from: ['pending', 'info_requested'], to: 'rejected' },
  request_info: { from: ['pending'], to: 'info_requested' },
  suspend: { from: ['approved'], to: 'suspended' },
  reactivate: { from: ['suspended', 'blocked'], to: 'approved' },
  block: { from: ['pending', 'info_requested', 'approved', 'suspended', 'rejected'], to: 'blocked' },
};

async function loadAll(admin) {
  const [p, r, c, q, pay] = await Promise.all([
    admin.from('partners').select('*').order('created_at', { ascending: false }),
    admin.from('partner_referrals').select('*'),
    admin.from('partner_commissions').select('*'),
    admin.from('partner_payout_requests').select('*').order('created_at', { ascending: false }),
    admin.from('partner_payouts').select('*').order('paid_at', { ascending: false }),
  ]);
  return { partners: p.data || [], referrals: r.data || [], commissions: c.data || [], requests: q.data || [], payouts: pay.data || [] };
}
function partnerRow(p, d) {
  const refs = d.referrals.filter((r) => r.partner_id === p.id);
  const comms = d.commissions.filter((c) => c.partner_id === p.id);
  const b = balances(comms, d.requests.filter((r) => r.partner_id === p.id));
  return {
    id: p.id, full_name: p.full_name, company: p.company, email: p.email, code: p.code, status: p.status, created_at: p.created_at, deleted_at: p.deleted_at,
    country: p.country, referrals: refs.length, active_clients: refs.filter((r) => r.status === 'active').length,
    revenue_cents: comms.filter((c) => c.kind === 'commission' && !['rejected', 'reversed'].includes(c.status)).reduce((s, c) => s + c.base_cents, 0),
    commission_cents: b.generated, pending_cents: b.pending, custom_terms: p.custom_terms,
  };
}

async function handle(request, { params }) {
  const s = await requireSuperAdmin();
  if (s.error) return s.error;
  const admin = createSupabaseAdminClient();
  const path = (await params).path || [];
  const [a, id, sub] = path;
  const method = request.method;
  const sp = new URL(request.url).searchParams;
  const actor = { actor: s.user.id, role: 'super_admin' };
  await admin.rpc('partner_approve_due');

  // ---------- Dashboard ----------
  if (a === 'dashboard') {
    const from = sp.get('from'); const to = sp.get('to');
    const d = await loadAll(admin);
    const comms = d.commissions.filter((c) => inRange(c.created_at, from, to) && !['rejected', 'reversed'].includes(c.status));
    const refs = d.referrals.filter((r) => inRange(r.created_at, from, to));
    const revenue = comms.filter((c) => c.kind === 'commission').reduce((s2, c) => s2 + c.base_cents, 0);
    const generated = comms.reduce((s2, c) => s2 + c.amount_cents, 0);
    const months = [];
    for (let i = 11; i >= 0; i--) {
      const dt = new Date(); dt.setUTCDate(1); dt.setUTCMonth(dt.getUTCMonth() - i);
      const key = dt.toISOString().slice(0, 7);
      const mc = d.commissions.filter((c) => c.created_at.startsWith(key) && !['rejected', 'reversed'].includes(c.status));
      months.push({
        month: key, revenue: mc.filter((c) => c.kind === 'commission').reduce((x, c) => x + c.base_cents, 0) / 100,
        commissions: mc.reduce((x, c) => x + c.amount_cents, 0) / 100,
        referrals: d.referrals.filter((r) => r.created_at.startsWith(key)).length,
        conversions: d.referrals.filter((r) => r.first_paid_at?.startsWith(key)).length,
      });
    }
    const live = d.partners.filter((p) => !p.deleted_at);
    return json({
      partners: live.length, active_partners: live.filter((p) => p.status === 'approved').length,
      pending_applications: live.filter((p) => ['pending', 'info_requested'].includes(p.status)).length,
      referrals: refs.length, conversions: refs.filter((r) => r.first_paid_at).length,
      revenue_cents: revenue, commissions_cents: generated,
      pending_cents: comms.filter((c) => c.status === 'pending').reduce((x, c) => x + c.amount_cents, 0),
      paid_cents: d.payouts.filter((p) => inRange(p.paid_at, from, to)).reduce((x, p) => x + p.amount_cents, 0),
      roi: generated > 0 ? Math.round(((revenue - generated) / generated) * 100) / 100 : null,
      net_cents: revenue - generated, months,
      open_payout_requests: d.requests.filter((r) => r.status === 'requested').length,
    });
  }

  // ---------- Partners ----------
  if (a === 'partners' && !id && method === 'GET') {
    const d = await loadAll(admin);
    const st = sp.get('status'); const q = str(sp.get('q')).toLowerCase();
    let rows = d.partners.map((p) => partnerRow(p, d));
    if (st === 'deleted') rows = rows.filter((r) => r.deleted_at); else rows = rows.filter((r) => !r.deleted_at && (!st || r.status === st || (st === 'applications' && ['pending', 'info_requested'].includes(r.status))));
    if (q) rows = rows.filter((r) => [r.full_name, r.email, r.code, r.company].some((v) => String(v || '').toLowerCase().includes(q)));
    return json({ partners: rows });
  }

  if (a === 'partners' && id && method === 'GET') {
    const { data: p } = await admin.from('partners').select('*').eq('id', id).maybeSingle();
    if (!p) return json({ error: 'No encontrado' }, 404);
    const cfg = await getSettings(admin);
    const [r, c, q, pay, apps, logs] = await Promise.all([
      admin.from('partner_referrals').select('*').eq('partner_id', id).order('created_at', { ascending: false }),
      admin.from('partner_commissions').select('*').eq('partner_id', id).order('created_at', { ascending: false }),
      admin.from('partner_payout_requests').select('*').eq('partner_id', id).order('created_at', { ascending: false }),
      admin.from('partner_payouts').select('*').eq('partner_id', id).order('paid_at', { ascending: false }),
      admin.from('partner_applications').select('*').eq('partner_id', id).order('created_at', { ascending: false }),
      admin.from('partner_audit_logs').select('*').eq('entity_id', id).order('created_at', { ascending: false }).limit(100),
    ]);
    const tIds = (r.data || []).map((x) => x.tenant_id);
    const { data: ts } = tIds.length ? await admin.from('tenants').select('id, name, plan_id, subscription_status').in('id', tIds) : { data: [] };
    return json({
      partner: p, effective_terms: effectiveTerms(p, cfg), balances: balances(c.data || [], q.data || []), missing_for_payout: payoutReadiness(p, cfg),
      referrals: (r.data || []).map((x) => ({ ...x, client: clientRef(x.tenant_id), tenant: (ts || []).find((t) => t.id === x.tenant_id) || null })),
      commissions: c.data || [], requests: q.data || [], payouts: pay.data || [], applications: apps.data || [], audit: logs.data || [],
    });
  }

  if (a === 'partners' && id && method === 'PATCH') {
    const f = await request.json().catch(() => ({}));
    const { data: p } = await admin.from('partners').select('*').eq('id', id).maybeSingle();
    if (!p) return json({ error: 'No encontrado' }, 404);
    const reason = str(f.reason, 1000) || null;
    if (f.action === 'delete') {
      if (p.deleted_at) return json({ ok: true });
      await admin.from('partners').update({ deleted_at: new Date().toISOString(), status: p.status === 'approved' ? 'suspended' : p.status, updated_at: new Date().toISOString() }).eq('id', id);
      await audit(admin, { ...actor, action: 'partner.deleted', entity: 'partner', entityId: id, before: { status: p.status }, after: { deleted: true, reason } });
      return json({ ok: true });
    }
    if (f.action === 'restore') {
      await admin.from('partners').update({ deleted_at: null, updated_at: new Date().toISOString() }).eq('id', id);
      await audit(admin, { ...actor, action: 'partner.restored', entity: 'partner', entityId: id });
      return json({ ok: true });
    }
    const t = TRANSITIONS[f.action];
    if (!t) return json({ error: 'Acción no válida' }, 400);
    if (!t.from.includes(p.status)) return json({ error: `No se puede ${f.action} un partner en estado ${p.status}` }, 409);
    if (['reject', 'block', 'suspend', 'request_info'].includes(f.action) && !reason) return json({ error: 'Indica el motivo' }, 400);
    const upd = { status: t.to, updated_at: new Date().toISOString() };
    if (f.action === 'approve' && !p.code) { upd.code = await generateCode(admin, p.company || p.full_name); upd.approved_at = new Date().toISOString(); upd.approved_by = s.user.id; }
    const { data: after, error } = await admin.from('partners').update(upd).eq('id', id).eq('status', p.status).select('*').maybeSingle();
    if (error || !after) return json({ error: error?.message || 'El estado cambió mientras tanto; recarga' }, 409);
    if (['approve', 'reject', 'request_info'].includes(f.action)) {
      const { data: app } = await admin.from('partner_applications').select('id').eq('partner_id', id).in('status', ['pending', 'info_requested']).order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (app) await admin.from('partner_applications').update({ status: t.to === 'approved' ? 'approved' : t.to, reason, reviewed_by: s.user.id, reviewed_at: new Date().toISOString() }).eq('id', app.id);
    }
    await audit(admin, { ...actor, action: `partner.${f.action}`, entity: 'partner', entityId: id, before: { status: p.status }, after: { status: t.to, code: after.code, reason } });
    return json({ partner: after });
  }

  if (a === 'partners' && id && method === 'PUT') {
    const f = await request.json().catch(() => ({}));
    const { data: p } = await admin.from('partners').select('*').eq('id', id).maybeSingle();
    if (!p) return json({ error: 'No encontrado' }, 404);
    const upd = {};
    for (const k of ['full_name', 'company', 'phone', 'country', 'website', 'socials', 'promo_method', 'tax_name', 'tax_id', 'tax_address', 'admin_notes']) if (k in f) upd[k] = str(f[k], 1000) || null;
    if ('custom_terms' in f) {
      const c = f.custom_terms;
      if (c == null) upd.custom_terms = null;
      else {
        const rate = Number(c.rate); const months = Number(c.duration_months);
        if (!(rate >= 0 && rate <= 100) || !(months >= 1 && months <= 120)) return json({ error: 'Porcentaje 0-100 y meses 1-120' }, 400);
        const plan_rates = {};
        for (const [k, v] of Object.entries(c.plan_rates || {})) if (v !== '' && v != null && Number(v) >= 0 && Number(v) <= 100) plan_rates[k] = Number(v);
        upd.custom_terms = { rate, duration_months: months, plan_rates };
      }
    }
    upd.updated_at = new Date().toISOString();
    const { data, error } = await admin.from('partners').update(upd).eq('id', id).select('*').single();
    if (error) return json({ error: error.message }, 400);
    // Las condiciones NUEVAS solo aplican a referidos futuros. Aplicarlas a referidos existentes exige acción expresa.
    let applied = 0;
    if (f.apply_to_existing === true && 'custom_terms' in f) {
      const cfg = await getSettings(admin);
      const terms = effectiveTerms(data, cfg);
      const { data: refs } = await admin.from('partner_referrals').select('id, terms_snapshot').eq('partner_id', id);
      for (const r of refs || []) {
        await admin.from('partner_referrals').update({ terms_snapshot: terms }).eq('id', r.id);
        await audit(admin, { ...actor, action: 'referral.terms_reassigned', entity: 'partner_referral', entityId: r.id, before: r.terms_snapshot, after: terms });
        applied++;
      }
    }
    await audit(admin, { ...actor, action: 'partner.updated', entity: 'partner', entityId: id, before: Object.fromEntries(Object.keys(upd).map((k) => [k, p[k]])), after: { ...upd, applied_to_existing: applied } });
    return json({ partner: data, applied_to_existing: applied });
  }

  // ---------- Configuración global ----------
  if (a === 'settings' && method === 'GET') {
    const { data } = await admin.from('partner_settings').select('*').eq('id', true).maybeSingle();
    const { data: hist } = await admin.from('partner_audit_logs').select('*').eq('action', 'settings.updated').order('created_at', { ascending: false }).limit(30);
    return json({ settings: data?.config || {}, updated_at: data?.updated_at, history: hist || [] });
  }
  if (a === 'settings' && method === 'PUT') {
    const f = await request.json().catch(() => ({}));
    const cur = await getSettings(admin);
    const num = (k, min, max) => { if (k in f) { const v = Number(f[k]); if (!(v >= min && v <= max)) throw Object.assign(new Error(`Valor no válido: ${k}`), { status: 400 }); return v; } return cur[k]; };
    let next;
    try {
      next = {
        ...cur,
        commission_rate: num('commission_rate', 0, 100), duration_months: num('duration_months', 1, 120),
        min_payout_cents: num('min_payout_cents', 0, 10000000), hold_days: num('hold_days', 0, 365), attribution_days: num('attribution_days', 1, 365),
      };
    } catch (e) { return json({ error: e.message }, 400); }
    if ('model' in f) next.model = f.model === 'one_time' ? 'one_time' : 'recurring';
    if (next.model === 'one_time') next.duration_months = 1;
    if ('payout_frequency' in f) next.payout_frequency = ['monthly', 'quarterly', 'on_request'].includes(f.payout_frequency) ? f.payout_frequency : 'monthly';
    if ('require_tax_data' in f) next.require_tax_data = f.require_tax_data !== false;
    if ('plan_rates' in f) { next.plan_rates = {}; for (const [k, v] of Object.entries(f.plan_rates || {})) if (v !== '' && v != null && Number(v) >= 0 && Number(v) <= 100) next.plan_rates[k] = Number(v); }
    for (const k of ['program_name', 'cancellation_policy', 'refund_policy', 'failed_payment_policy', 'returning_customer_policy', 'attribution_policy', 'fraud_policy', 'terms_text', 'terms_version']) if (k in f) next[k] = str(f[k], 20000);
    const { error } = await admin.from('partner_settings').update({ config: next, updated_at: new Date().toISOString(), updated_by: s.user.id }).eq('id', true);
    if (error) return json({ error: error.message }, 400);
    const changed = Object.keys(next).filter((k) => JSON.stringify(next[k]) !== JSON.stringify(cur[k]));
    await audit(admin, { ...actor, action: 'settings.updated', entity: 'partner_settings', entityId: 'global', before: Object.fromEntries(changed.map((k) => [k, cur[k]])), after: Object.fromEntries(changed.map((k) => [k, next[k]])) });
    return json({ settings: next });
  }

  // ---------- Comisiones (acciones manuales expresas y auditadas) ----------
  if (a === 'commissions' && !id && method === 'GET') {
    const d = await loadAll(admin);
    const st = sp.get('status'); const pid = sp.get('partner'); const from = sp.get('from'); const to = sp.get('to');
    const names = Object.fromEntries(d.partners.map((p) => [p.id, `${p.full_name} (${p.code || '-'})`]));
    return json({ commissions: d.commissions.filter((c) => (!st || c.status === st) && (!pid || c.partner_id === pid) && inRange(c.created_at, from, to)).sort((x, y) => (x.created_at < y.created_at ? 1 : -1)).map((c) => ({ ...c, partner: names[c.partner_id], client: clientRef(c.tenant_id) })) });
  }
  if (a === 'commissions' && id && method === 'POST') {
    const f = await request.json().catch(() => ({}));
    const reason = str(f.reason, 1000);
    if (!reason) return json({ error: 'Indica el motivo' }, 400);
    const { data: c } = await admin.from('partner_commissions').select('*').eq('id', id).maybeSingle();
    if (!c) return json({ error: 'No encontrada' }, 404);
    if (f.action === 'reject') {
      if (!['pending', 'approved'].includes(c.status) || c.payout_request_id) return json({ error: 'Solo se pueden rechazar comisiones pendientes o aprobadas sin solicitud de cobro' }, 409);
      await admin.from('partner_commissions').update({ status: 'rejected', reason }).eq('id', id).eq('status', c.status);
      await audit(admin, { ...actor, action: 'commission.rejected', entity: 'partner_commission', entityId: id, before: { status: c.status }, after: { status: 'rejected', reason } });
      return json({ ok: true });
    }
    if (f.action === 'adjust') {
      const cents = Math.round(Number(f.amount_eur) * 100);
      if (!Number.isFinite(cents) || cents === 0 || Math.abs(cents) > 1000000) return json({ error: 'Importe no válido' }, 400);
      const { data: adj, error } = await admin.from('partner_commissions').insert({
        partner_id: c.partner_id, referral_id: c.referral_id, tenant_id: c.tenant_id, kind: 'adjustment', source_key: `adj:${crypto.randomUUID()}`,
        related_commission_id: c.id, amount_cents: cents, status: 'approved', approved_at: new Date().toISOString(), concept: 'Ajuste manual', reason, created_by: s.user.id,
      }).select('id').single();
      if (error) return json({ error: error.message }, 400);
      await audit(admin, { ...actor, action: 'commission.adjusted', entity: 'partner_commission', entityId: adj.id, after: { related: c.id, amount_cents: cents, reason } });
      return json({ ok: true });
    }
    return json({ error: 'Acción no válida' }, 400);
  }

  // ---------- Liquidaciones ----------
  if (a === 'payouts' && !id && method === 'GET') {
    const d = await loadAll(admin);
    const st = sp.get('status'); const pid = sp.get('partner'); const from = sp.get('from'); const to = sp.get('to');
    const cfg = await getSettings(admin);
    const pm = Object.fromEntries(d.partners.map((p) => [p.id, p]));
    return json({
      requests: d.requests.filter((r) => (!st || r.status === st) && (!pid || r.partner_id === pid) && inRange(r.created_at, from, to)).map((r) => ({
        ...r, partner: pm[r.partner_id] ? { id: r.partner_id, name: pm[r.partner_id].full_name, code: pm[r.partner_id].code, payout_method: pm[r.partner_id].payout_method, payout_details: pm[r.partner_id].payout_details, tax_id: pm[r.partner_id].tax_id } : null,
        missing: pm[r.partner_id] ? payoutReadiness(pm[r.partner_id], cfg) : [], payout: d.payouts.find((p) => p.request_id === r.id) || null,
      })),
    });
  }
  if (a === 'payouts' && id && method === 'POST') {
    const f = await request.json().catch(() => ({}));
    const { data: r } = await admin.from('partner_payout_requests').select('*').eq('id', id).maybeSingle();
    if (!r) return json({ error: 'No encontrada' }, 404);
    const now = new Date().toISOString();
    if (f.action === 'approve') {
      if (r.status !== 'requested') return json({ error: 'Solo se aprueban solicitudes nuevas' }, 409);
      const { data: p } = await admin.from('partners').select('*').eq('id', r.partner_id).single();
      const missing = payoutReadiness(p, await getSettings(admin));
      if (missing.length) return json({ error: `Faltan requisitos fiscales o de pago: ${missing.join(', ')}` }, 409);
      await admin.from('partner_payout_requests').update({ status: 'approved', decided_by: s.user.id, decided_at: now }).eq('id', id).eq('status', 'requested');
    } else if (f.action === 'reject') {
      if (!['requested', 'approved'].includes(r.status)) return json({ error: 'No se puede rechazar' }, 409);
      if (!str(f.reason)) return json({ error: 'Indica el motivo' }, 400);
      await admin.from('partner_payout_requests').update({ status: 'rejected', reason: str(f.reason, 1000), decided_by: s.user.id, decided_at: now }).eq('id', id).eq('status', r.status);
      await admin.from('partner_commissions').update({ payout_request_id: null }).eq('payout_request_id', id).eq('status', 'approved'); // vuelven al saldo disponible
    } else if (f.action === 'paid') {
      if (r.status !== 'approved') return json({ error: 'Primero aprueba la solicitud' }, 409);
      if (!str(f.reference)) return json({ error: 'Indica la referencia de la transferencia' }, 400);
      const { error } = await admin.from('partner_payouts').insert({ request_id: id, partner_id: r.partner_id, amount_cents: r.amount_cents, method: str(f.method, 40) || null, reference: str(f.reference, 120), paid_by: s.user.id });
      if (error) return json({ error: /duplicate/i.test(error.message) ? 'Este pago ya está registrado' : error.message }, 409);
      await admin.from('partner_payout_requests').update({ status: 'paid', decided_by: s.user.id, decided_at: now }).eq('id', id);
      await admin.from('partner_commissions').update({ status: 'paid' }).eq('payout_request_id', id).eq('status', 'approved');
    } else return json({ error: 'Acción no válida' }, 400);
    await audit(admin, { ...actor, action: `payout.${f.action}`, entity: 'payout_request', entityId: id, before: { status: r.status }, after: { reason: f.reason || null, reference: f.reference || null, amount_cents: r.amount_cents } });
    return json({ ok: true });
  }

  // ---------- Materiales ----------
  if (a === 'creatives') {
    if (method === 'GET') { const { data } = await admin.from('partner_creatives').select('*').order('created_at', { ascending: false }); return json({ creatives: data || [] }); }
    const f = await request.json().catch(() => ({}));
    if (method === 'DELETE') {
      await admin.from('partner_creatives').delete().eq('id', id);
      await audit(admin, { ...actor, action: 'creative.deleted', entity: 'partner_creative', entityId: id });
      return json({ ok: true });
    }
    const row = { title: str(f.title, 160), kind: f.kind, description: str(f.description, 1000) || null, url: str(f.url, 1000) || null, text_content: str(f.text_content, 5000) || null, active: f.active !== false, updated_at: new Date().toISOString() };
    if (!row.title || !['banner', 'image', 'logo', 'text', 'creative', 'link', 'document'].includes(row.kind)) return json({ error: 'Título y tipo obligatorios' }, 400);
    if (row.url && !/^https?:\/\//.test(row.url) && !row.url.startsWith('/')) return json({ error: 'URL no válida' }, 400);
    const q = method === 'PUT' ? admin.from('partner_creatives').update(row).eq('id', id) : admin.from('partner_creatives').insert(row);
    const { data, error } = await q.select('*').single();
    if (error) return json({ error: error.message }, 400);
    await audit(admin, { ...actor, action: method === 'PUT' ? 'creative.updated' : 'creative.created', entity: 'partner_creative', entityId: data.id, after: row });
    return json({ creative: data });
  }

  // ---------- Conciliación manual ----------
  if (a === 'reconcile' && method === 'POST') {
    const r = await reconcile(admin, isStripeConfigured() ? getStripe() : null);
    await audit(admin, { ...actor, action: 'reconcile.manual', entity: 'partner_settings', entityId: 'global', after: r });
    return json(r);
  }

  // ---------- Auditoría ----------
  if (a === 'audit') {
    const { data } = await admin.from('partner_audit_logs').select('*').order('created_at', { ascending: false }).limit(300);
    return json({ audit: data || [] });
  }

  // ---------- Exportaciones CSV (Excel) ----------
  if (a === 'export') {
    const d = await loadAll(admin);
    const from = sp.get('from'); const to = sp.get('to');
    const names = Object.fromEntries(d.partners.map((p) => [p.id, p.full_name]));
    const codes = Object.fromEntries(d.partners.map((p) => [p.id, p.code]));
    let csv; const type = id;
    if (type === 'partners') csv = toCsv(d.partners.map((p) => partnerRow(p, d)), [['full_name', 'Nombre'], ['company', 'Empresa'], ['email', 'Email'], ['code', 'Código'], ['status', 'Estado'], ['country', 'País'], [(r) => r.created_at?.slice(0, 10), 'Alta'], ['referrals', 'Referidos'], ['active_clients', 'Clientes activos'], [(r) => eur(r.revenue_cents), 'Ingresos (€)'], [(r) => eur(r.commission_cents), 'Comisiones (€)'], [(r) => eur(r.pending_cents), 'Pendiente (€)']]);
    else if (type === 'referrals' || type === 'conversions') {
      const rows = d.referrals.filter((r) => inRange(type === 'conversions' ? (r.first_paid_at || '') : r.created_at, from, to) && (type !== 'conversions' || r.first_paid_at));
      csv = toCsv(rows, [[(r) => clientRef(r.tenant_id), 'Cliente'], [(r) => names[r.partner_id], 'Partner'], [(r) => codes[r.partner_id], 'Código'], [(r) => r.created_at?.slice(0, 10), 'Registro'], [(r) => r.first_paid_at?.slice(0, 10) || '', 'Primera conversión'], ['status', 'Estado'], ['months_used', 'Meses usados'], [(r) => r.terms_snapshot?.rate, '% comisión']]);
    } else if (type === 'commissions') csv = toCsv(d.commissions.filter((c) => inRange(c.created_at, from, to)), [[(c) => c.created_at?.slice(0, 10), 'Fecha'], [(c) => names[c.partner_id], 'Partner'], [(c) => clientRef(c.tenant_id), 'Cliente'], ['kind', 'Tipo'], ['concept', 'Concepto'], ['stripe_invoice_id', 'Factura Stripe'], [(c) => eur(c.base_cents), 'Base neta (€)'], ['rate', '%'], [(c) => eur(c.amount_cents), 'Importe (€)'], ['status', 'Estado'], [(c) => c.period_start?.slice(0, 10) || '', 'Periodo desde'], [(c) => c.period_end?.slice(0, 10) || '', 'Periodo hasta']]);
    else if (type === 'payouts') csv = toCsv(d.requests.filter((r) => inRange(r.created_at, from, to)), [[(r) => r.created_at?.slice(0, 10), 'Solicitud'], [(r) => names[r.partner_id], 'Partner'], [(r) => eur(r.amount_cents), 'Importe (€)'], ['status', 'Estado'], [(r) => d.payouts.find((p) => p.request_id === r.id)?.reference || '', 'Referencia'], [(r) => d.payouts.find((p) => p.request_id === r.id)?.paid_at?.slice(0, 10) || '', 'Pagado']]);
    else if (type === 'by_partner' || type === 'by_period') {
      const comms = d.commissions.filter((c) => inRange(c.created_at, from, to) && !['rejected', 'reversed'].includes(c.status));
      const key = type === 'by_partner' ? (c) => names[c.partner_id] : (c) => c.created_at.slice(0, 7);
      const g = {};
      for (const c of comms) { const k = key(c); g[k] = g[k] || { k, revenue: 0, commissions: 0, n: 0 }; g[k].commissions += c.amount_cents; if (c.kind === 'commission') { g[k].revenue += c.base_cents; g[k].n++; } }
      csv = toCsv(Object.values(g), [['k', type === 'by_partner' ? 'Partner' : 'Mes'], ['n', 'Pagos con comisión'], [(r) => eur(r.revenue), 'Ingresos netos (€)'], [(r) => eur(r.commissions), 'Comisiones (€)']]);
    } else return json({ error: 'Tipo no válido' }, 400);
    await audit(admin, { ...actor, action: 'export.downloaded', entity: 'export', entityId: type, after: { from, to } });
    return new NextResponse(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="partners-${type}-${new Date().toISOString().slice(0, 10)}.csv"` } });
  }

  return json({ error: 'No encontrado', statuses: PARTNER_STATUSES }, 404);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
