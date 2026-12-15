'use client';

// Super Admin → Partners. Todas las acciones se validan y auditan en el backend (/api/admin/partners).
import { useCallback, useEffect, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';
import { Users, UserCheck, Inbox, UserPlus, TrendingUp, BadgeEuro, Clock, Wallet, Scale, RefreshCw, X } from 'lucide-react';
import { api, eur, fdate, StatusBadge, StatCard, Table, Field, inputCls, Filters } from '@/components/partners/ui';

const TABS = [['resumen', 'Resumen'], ['partners', 'Partners'], ['solicitudes', 'Solicitudes'], ['comisiones', 'Comisiones'], ['pagos', 'Pagos'], ['materiales', 'Materiales'], ['config', 'Configuración'], ['informes', 'Informes'], ['auditoria', 'Auditoría']];
const ACTIONS = { pending: ['approve', 'request_info', 'reject', 'block'], info_requested: ['approve', 'reject', 'block'], approved: ['suspend', 'block'], suspended: ['reactivate', 'block'], blocked: ['reactivate'], rejected: ['approve', 'block'] };
const ALABEL = { approve: 'Aprobar', reject: 'Rechazar', request_info: 'Pedir información', suspend: 'Suspender', reactivate: 'Reactivar', block: 'Bloquear', delete: 'Eliminar', restore: 'Restaurar' };

export default function PartnersAdminView() {
  const [tab, setTab] = useState('resumen');
  const [detail, setDetail] = useState(null);
  return (
    <div className="space-y-5" data-testid="sa-partners">
      <div><h1 className="text-2xl font-bold">Reserva360 Partners</h1><p className="text-sm text-muted-foreground">Programa de partners y afiliados: comisiones generadas solo con pagos confirmados por Stripe.</p></div>
      <div className="flex flex-wrap gap-1 border-b pb-2">
        {TABS.map(([k, l]) => <button key={k} onClick={() => setTab(k)} data-testid={`sa-p-tab-${k}`} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === k ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`}>{l}</button>)}
      </div>
      {tab === 'resumen' && <Dash setTab={setTab} />}
      {tab === 'partners' && <PartnerList onOpen={setDetail} />}
      {tab === 'solicitudes' && <PartnerList onOpen={setDetail} applications />}
      {tab === 'comisiones' && <AdminCommissions />}
      {tab === 'pagos' && <AdminPayouts />}
      {tab === 'materiales' && <AdminCreatives />}
      {tab === 'config' && <Settings />}
      {tab === 'informes' && <Reports />}
      {tab === 'auditoria' && <Audit />}
      {detail && <Detail id={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}

function Dash({ setTab }) {
  const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [d, setD] = useState(null); const [rec, setRec] = useState(null);
  useEffect(() => { api(`/api/admin/partners/dashboard?${new URLSearchParams(Object.entries({ from, to }).filter(([, v]) => v))}`).then(setD).catch(() => {}); }, [from, to]);
  if (!d) return <p className="text-slate-500">Cargando…</p>;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Filters from={from} setFrom={setFrom} to={to} setTo={setTo} />
        <button onClick={async () => setRec(await api('/api/admin/partners/reconcile', { method: 'POST' }).catch((e) => ({ errors: [e.message] })))} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm"><RefreshCw className="h-4 w-4" />Conciliar con Stripe ahora</button>
      </div>
      {rec && <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">Conciliación: {rec.invoices ?? 0} facturas revisadas, {rec.created ?? 0} comisiones nuevas, {rec.refunds ?? 0} reversos, {rec.approved ?? 0} aprobadas{rec.errors?.length ? ` · errores: ${rec.errors.join('; ')}` : ''}.</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Partners" value={d.partners} icon={Users} onClick={() => setTab('partners')} />
        <StatCard label="Activos" value={d.active_partners} icon={UserCheck} onClick={() => setTab('partners')} />
        <StatCard label="Solicitudes pendientes" value={d.pending_applications} icon={Inbox} onClick={() => setTab('solicitudes')} testid="sa-p-card-pending" />
        <StatCard label="Clientes referidos" value={d.referrals} icon={UserPlus} onClick={() => setTab('informes')} />
        <StatCard label="Conversiones" value={d.conversions} icon={TrendingUp} onClick={() => setTab('informes')} />
        <StatCard label="Ingresos por partners" value={eur(d.revenue_cents)} hint="Neto cobrado sin IVA" icon={BadgeEuro} onClick={() => setTab('comisiones')} />
        <StatCard label="Comisiones generadas" value={eur(d.commissions_cents)} icon={BadgeEuro} onClick={() => setTab('comisiones')} />
        <StatCard label="Comisiones pendientes" value={eur(d.pending_cents)} icon={Clock} onClick={() => setTab('comisiones')} />
        <StatCard label="Comisiones pagadas" value={eur(d.paid_cents)} hint={`${d.open_payout_requests} solicitudes abiertas`} icon={Wallet} onClick={() => setTab('pagos')} />
        <StatCard label="Rentabilidad" value={eur(d.net_cents)} hint={d.roi != null ? `${d.roi}× ingresos netos por € de comisión` : 'Sin comisiones aún'} icon={Scale} onClick={() => setTab('informes')} />
      </div>
      <div className="rounded-2xl border bg-white p-4">
        <h2 className="mb-3 font-semibold">Evolución mensual (12 meses)</h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={d.months}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="month" fontSize={11} /><YAxis fontSize={11} /><Tooltip /><Legend />
              <Bar dataKey="revenue" name="Ingresos (€)" fill="#6366f1" /><Bar dataKey="commissions" name="Comisiones (€)" fill="#10b981" /><Bar dataKey="conversions" name="Conversiones" fill="#f59e0b" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function PartnerList({ onOpen, applications }) {
  const [rows, setRows] = useState(null); const [status, setStatus] = useState(applications ? 'applications' : ''); const [q, setQ] = useState('');
  const load = useCallback(() => api(`/api/admin/partners/partners?${new URLSearchParams(Object.entries({ status, q }).filter(([, v]) => v))}`).then((d) => setRows(d.partners)).catch(() => setRows([])), [status, q]);
  useEffect(() => { load(); }, [load]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <input className={`${inputCls} w-64`} placeholder="Buscar nombre, email o código" value={q} onChange={(e) => setQ(e.target.value)} />
        {!applications && <select className={`${inputCls} w-auto`} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Todos</option>{['pending', 'info_requested', 'approved', 'suspended', 'blocked', 'rejected', 'deleted'].map((s) => <option key={s} value={s}>{s}</option>)}</select>}
      </div>
      {rows && <Table testid="sa-p-list" rows={rows} empty={applications ? 'No hay solicitudes pendientes' : 'Sin partners'} cols={[
        { k: 'full_name', t: 'Nombre', r: (r) => <button className="font-medium text-indigo-700 hover:underline" onClick={() => onOpen(r.id)}>{r.full_name}</button> },
        { k: 'email', t: 'Email' }, { k: 'code', t: 'Código', r: (r) => <span className="font-mono text-xs">{r.code || '—'}</span> }, { k: 'created_at', t: 'Alta', r: (r) => fdate(r.created_at) },
        { k: 'referrals', t: 'Referidos' }, { k: 'active_clients', t: 'Activos' }, { k: 'revenue_cents', t: 'Ingresos', r: (r) => eur(r.revenue_cents) },
        { k: 'commission_cents', t: 'Comisiones', r: (r) => eur(r.commission_cents) }, { k: 'pending_cents', t: 'Pendiente', r: (r) => eur(r.pending_cents) },
        { k: 'status', t: 'Estado', r: (r) => (r.deleted_at ? <StatusBadge s="cancelled" /> : <StatusBadge s={r.status} />) },
      ]} />}
    </div>
  );
}

function Detail({ id, onClose }) {
  const [d, setD] = useState(null); const [msg, setMsg] = useState(null); const [terms, setTerms] = useState(null); const [notes, setNotes] = useState('');
  const load = useCallback(() => api(`/api/admin/partners/partners/${id}`).then((x) => { setD(x); setNotes(x.partner.admin_notes || ''); setTerms(x.partner.custom_terms ? { rate: x.partner.custom_terms.rate, duration_months: x.partner.custom_terms.duration_months, pro: x.partner.custom_terms.plan_rates?.plan_pro ?? '', business: x.partner.custom_terms.plan_rates?.plan_business ?? '' } : null); }), [id]);
  useEffect(() => { load(); }, [load]);
  async function act(action) {
    const reason = ['reject', 'block', 'suspend', 'request_info', 'delete'].includes(action) ? window.prompt(`Motivo para "${ALABEL[action]}"`) : '';
    if (reason === null) return;
    try { await api(`/api/admin/partners/partners/${id}`, { method: 'PATCH', body: { action, reason } }); setMsg({ ok: true, t: 'Hecho' }); load(); } catch (e) { setMsg({ ok: false, t: e.message }); }
  }
  async function saveTerms(applyExisting) {
    if (applyExisting && !window.confirm('Esto cambiará las condiciones de TODOS los clientes ya referidos por este partner (solo para pagos futuros) y quedará registrado. ¿Continuar?')) return;
    const custom_terms = terms ? { rate: terms.rate, duration_months: terms.duration_months, plan_rates: { plan_pro: terms.pro, plan_business: terms.business } } : null;
    try { const r = await api(`/api/admin/partners/partners/${id}`, { method: 'PUT', body: { custom_terms, admin_notes: notes, apply_to_existing: applyExisting } }); setMsg({ ok: true, t: `Guardado${r.applied_to_existing ? ` y aplicado a ${r.applied_to_existing} referidos` : ' (solo para nuevos referidos)'}` }); load(); } catch (e) { setMsg({ ok: false, t: e.message }); }
  }
  const p = d?.partner;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div className="h-full w-full max-w-3xl overflow-y-auto bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()} data-testid="sa-p-detail">
        <div className="flex items-start justify-between"><h2 className="text-xl font-bold">{p?.full_name || 'Cargando…'}</h2><button onClick={onClose} aria-label="Cerrar"><X className="h-5 w-5" /></button></div>
        {p && (
          <div className="mt-4 space-y-5 text-sm">
            <div className="flex flex-wrap items-center gap-2"><StatusBadge s={p.status} /><span className="font-mono">{p.code || 'sin código'}</span><span>{p.email}</span>{p.deleted_at && <span className="text-rose-600">Eliminado</span>}</div>
            <div className="flex flex-wrap gap-2">
              {(ACTIONS[p.status] || []).map((a) => <button key={a} onClick={() => act(a)} data-testid={`sa-p-act-${a}`} className={`rounded-lg px-3 py-1.5 font-medium ${a === 'approve' || a === 'reactivate' ? 'bg-emerald-600 text-white' : 'border'}`}>{ALABEL[a]}</button>)}
              <button onClick={() => act(p.deleted_at ? 'restore' : 'delete')} className="rounded-lg border border-rose-200 px-3 py-1.5 text-rose-700">{p.deleted_at ? 'Restaurar' : 'Eliminar (lógico)'}</button>
            </div>
            {msg && <p className={`rounded-lg p-2 ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>{msg.t}</p>}
            <div className="grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-2">
              {[['Empresa', p.company], ['Tipo', p.partner_type], ['Teléfono', p.phone], ['País', p.country], ['Web', p.website], ['Redes', p.socials], ['Promoción', p.promo_method], ['NIF', p.tax_id], ['Fiscal', p.tax_name], ['Cobro', p.payout_method]].map(([k, v]) => <div key={k}><span className="text-slate-500">{k}:</span> {v || '—'}</div>)}
              <div className="sm:col-span-2"><span className="text-slate-500">Cómo promocionará:</span> {p.promo_description}</div>
              {d.missing_for_payout.length > 0 && <div className="text-amber-700 sm:col-span-2">Falta para liquidar: {d.missing_for_payout.join(', ')}</div>}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4"><StatCard label="Generado" value={eur(d.balances.generated)} /><StatCard label="Pendiente" value={eur(d.balances.pending)} /><StatCard label="Disponible" value={eur(d.balances.available)} /><StatCard label="Pagado" value={eur(d.balances.paid)} /></div>
            <section className="rounded-xl border p-3">
              <h3 className="font-semibold">Condiciones individuales</h3>
              <p className="text-xs text-slate-500">Vigentes: {d.effective_terms.rate} % · {d.effective_terms.duration_months} meses. Los cambios solo afectan a nuevos referidos salvo que los apliques expresamente.</p>
              <label className="mt-2 flex items-center gap-2"><input type="checkbox" checked={!!terms} onChange={(e) => setTerms(e.target.checked ? { rate: d.effective_terms.rate, duration_months: d.effective_terms.duration_months, pro: '', business: '' } : null)} data-testid="sa-p-custom-toggle" />Usar condiciones personalizadas</label>
              {terms && <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[['rate', '% comisión'], ['duration_months', 'Meses'], ['pro', '% plan Pro'], ['business', '% plan Business']].map(([k, l]) => <Field key={k} label={l}><input type="number" className={inputCls} value={terms[k]} onChange={(e) => setTerms({ ...terms, [k]: e.target.value })} data-testid={`sa-p-terms-${k}`} /></Field>)}
              </div>}
              <Field label="Notas internas"><textarea rows={2} className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
              <div className="mt-2 flex flex-wrap gap-2"><button onClick={() => saveTerms(false)} className="rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white" data-testid="sa-p-terms-save">Guardar</button><button onClick={() => saveTerms(true)} className="rounded-lg border px-3 py-1.5">Guardar y aplicar a referidos existentes</button></div>
            </section>
            <h3 className="font-semibold">Referidos</h3>
            <Table rows={d.referrals} cols={[{ k: 'client', t: 'Cliente', r: (r) => `${r.client} · ${r.tenant?.name || ''}` }, { k: 'created_at', t: 'Registro', r: (r) => fdate(r.created_at) }, { k: 'plan', t: 'Plan', r: (r) => r.tenant?.plan_id || '—' }, { k: 'months_used', t: 'Meses usados' }, { k: 'rate', t: '%', r: (r) => r.terms_snapshot?.rate }, { k: 'status', t: 'Estado', r: (r) => <StatusBadge s={r.status} /> }]} />
            <h3 className="font-semibold">Comisiones</h3>
            <Table rows={d.commissions} cols={[{ k: 'created_at', t: 'Fecha', r: (r) => fdate(r.created_at) }, { k: 'concept', t: 'Concepto' }, { k: 'stripe_invoice_id', t: 'Factura', r: (r) => <span className="font-mono text-xs">{r.stripe_invoice_id || '—'}</span> }, { k: 'amount_cents', t: 'Importe', r: (r) => eur(r.amount_cents) }, { k: 'status', t: 'Estado', r: (r) => <StatusBadge s={r.status} /> }]} />
            <h3 className="font-semibold">Pagos</h3>
            <Table rows={d.requests} cols={[{ k: 'created_at', t: 'Fecha', r: (r) => fdate(r.created_at) }, { k: 'amount_cents', t: 'Importe', r: (r) => eur(r.amount_cents) }, { k: 'status', t: 'Estado', r: (r) => <StatusBadge s={r.status} /> }]} />
            <h3 className="font-semibold">Historial</h3>
            <ul className="space-y-1 text-xs text-slate-600">{d.audit.map((l) => <li key={l.id}>{new Date(l.created_at).toLocaleString('es-ES')} · <b>{l.action}</b> {l.after?.reason ? `· ${l.after.reason}` : ''}</li>)}</ul>
          </div>
        )}
      </div>
    </div>
  );
}

function AdminCommissions() {
  const [rows, setRows] = useState(null); const [status, setStatus] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const load = useCallback(() => api(`/api/admin/partners/commissions?${new URLSearchParams(Object.entries({ status, from, to }).filter(([, v]) => v))}`).then((d) => setRows(d.commissions)).catch(() => setRows([])), [status, from, to]);
  useEffect(() => { load(); }, [load]);
  async function act(c, action) {
    const reason = window.prompt('Motivo (queda registrado)'); if (!reason) return;
    const amount_eur = action === 'adjust' ? window.prompt('Importe del ajuste en € (negativo para restar)') : undefined;
    if (action === 'adjust' && !amount_eur) return;
    try { await api(`/api/admin/partners/commissions/${c.id}`, { method: 'POST', body: { action, reason, amount_eur } }); load(); } catch (e) { alert(e.message); }
  }
  return (
    <div className="space-y-3">
      <Filters status={status} setStatus={setStatus} from={from} setFrom={setFrom} to={to} setTo={setTo} statuses={[['pending', 'Pendientes'], ['approved', 'Aprobadas'], ['paid', 'Pagadas'], ['rejected', 'Rechazadas'], ['reversed', 'Revertidas']]} />
      {rows && <Table testid="sa-p-commissions" rows={rows} cols={[
        { k: 'created_at', t: 'Fecha', r: (r) => fdate(r.created_at) }, { k: 'partner', t: 'Partner' }, { k: 'client', t: 'Cliente', r: (r) => <span className="font-mono text-xs">{r.client}</span> },
        { k: 'concept', t: 'Concepto' }, { k: 'stripe_invoice_id', t: 'Factura Stripe', r: (r) => <span className="font-mono text-xs">{r.stripe_invoice_id || '—'}</span> },
        { k: 'base', t: 'Base', r: (r) => (r.base_cents ? `${eur(r.base_cents)} · ${r.rate}%` : '—') }, { k: 'amount_cents', t: 'Importe', r: (r) => eur(r.amount_cents) },
        { k: 'status', t: 'Estado', r: (r) => <StatusBadge s={r.status} /> },
        { k: 'a', t: '', r: (r) => <div className="flex gap-1">{['pending', 'approved'].includes(r.status) && !r.payout_request_id && <button className="text-xs text-rose-600 underline" onClick={() => act(r, 'reject')}>Rechazar</button>}<button className="text-xs underline" onClick={() => act(r, 'adjust')}>Ajuste</button></div> },
      ]} />}
    </div>
  );
}

function AdminPayouts() {
  const [rows, setRows] = useState(null); const [status, setStatus] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const load = useCallback(() => api(`/api/admin/partners/payouts?${new URLSearchParams(Object.entries({ status, from, to }).filter(([, v]) => v))}`).then((d) => setRows(d.requests)).catch(() => setRows([])), [status, from, to]);
  useEffect(() => { load(); }, [load]);
  async function act(r, action) {
    const body = { action };
    if (action === 'reject') { body.reason = window.prompt('Motivo del rechazo'); if (!body.reason) return; }
    if (action === 'paid') { body.reference = window.prompt('Referencia de la transferencia / PayPal'); if (!body.reference) return; body.method = r.partner?.payout_method === 'paypal' ? 'PayPal' : 'Transferencia'; }
    try { await api(`/api/admin/partners/payouts/${r.id}`, { method: 'POST', body }); load(); } catch (e) { alert(e.message); }
  }
  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">Las transferencias se hacen fuera de la app; aquí se registran. No hay pagos automáticos.</p>
      <Filters status={status} setStatus={setStatus} from={from} setFrom={setFrom} to={to} setTo={setTo} statuses={[['requested', 'Solicitadas'], ['approved', 'Aprobadas'], ['paid', 'Pagadas'], ['rejected', 'Rechazadas']]} />
      {rows && <Table testid="sa-p-payouts" rows={rows} empty="Sin solicitudes" cols={[
        { k: 'created_at', t: 'Fecha', r: (r) => fdate(r.created_at) }, { k: 'partner', t: 'Partner', r: (r) => `${r.partner?.name || ''} (${r.partner?.code || ''})` },
        { k: 'amount_cents', t: 'Importe', r: (r) => <b>{eur(r.amount_cents)}</b> },
        { k: 'pay', t: 'Datos de cobro', r: (r) => <span className="text-xs">{r.partner?.payout_method === 'paypal' ? r.partner?.payout_details?.paypal_email : r.partner?.payout_details?.iban || '—'}{r.missing?.length ? <span className="block text-amber-700">Falta: {r.missing.join(', ')}</span> : null}</span> },
        { k: 'status', t: 'Estado', r: (r) => <div><StatusBadge s={r.status} />{r.payout?.reference && <div className="text-xs text-slate-500">Ref. {r.payout.reference}</div>}{r.reason && <div className="text-xs text-slate-500">{r.reason}</div>}</div> },
        { k: 'a', t: '', r: (r) => <div className="flex gap-2 text-xs">{r.status === 'requested' && <button className="text-emerald-700 underline" onClick={() => act(r, 'approve')}>Aprobar</button>}{r.status === 'approved' && <button className="text-indigo-700 underline" onClick={() => act(r, 'paid')}>Marcar pagado</button>}{['requested', 'approved'].includes(r.status) && <button className="text-rose-600 underline" onClick={() => act(r, 'reject')}>Rechazar</button>}</div> },
      ]} />}
    </div>
  );
}

function AdminCreatives() {
  const [rows, setRows] = useState([]); const [f, setF] = useState({ kind: 'banner' }); const [msg, setMsg] = useState(null);
  const load = () => api('/api/admin/partners/creatives').then((d) => setRows(d.creatives)).catch(() => {});
  useEffect(() => { load(); }, []);
  async function save(e) { e.preventDefault(); try { await api(`/api/admin/partners/creatives${f.id ? `/${f.id}` : ''}`, { method: f.id ? 'PUT' : 'POST', body: f }); setF({ kind: 'banner' }); setMsg(null); load(); } catch (err) { setMsg(err.message); } }
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
      <form onSubmit={save} className="space-y-2 rounded-2xl border bg-white p-4">
        <h2 className="font-semibold">{f.id ? 'Editar material' : 'Nuevo material'}</h2>
        <Field label="Título"><input className={inputCls} value={f.title || ''} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Tipo"><select className={inputCls} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{['banner', 'image', 'logo', 'text', 'creative', 'link', 'document'].map((k) => <option key={k}>{k}</option>)}</select></Field>
        <Field label="URL del archivo o enlace" hint="Sube el archivo a tu almacenamiento y pega aquí su URL pública (p. ej. /brand/logo.png)"><input className={inputCls} value={f.url || ''} onChange={(e) => setF({ ...f, url: e.target.value })} /></Field>
        <Field label="Descripción"><input className={inputCls} value={f.description || ''} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <Field label="Texto promocional" hint="Usa {ENLACE} y {CODIGO}: se sustituyen por los de cada partner"><textarea rows={3} className={inputCls} value={f.text_content || ''} onChange={(e) => setF({ ...f, text_content: e.target.value })} /></Field>
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={f.active !== false} onChange={(e) => setF({ ...f, active: e.target.checked })} />Visible para partners</label>
        {msg && <p className="text-sm text-rose-600">{msg}</p>}
        <button className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white">Guardar</button>
      </form>
      <Table rows={rows} cols={[{ k: 'title', t: 'Título' }, { k: 'kind', t: 'Tipo' }, { k: 'active', t: 'Visible', r: (r) => (r.active ? 'Sí' : 'No') }, { k: 'a', t: '', r: (r) => <div className="flex gap-2 text-xs"><button className="underline" onClick={() => setF(r)}>Editar</button><button className="text-rose-600 underline" onClick={async () => { if (window.confirm('¿Eliminar?')) { await api(`/api/admin/partners/creatives/${r.id}`, { method: 'DELETE' }); load(); } }}>Eliminar</button></div> }]} />
    </div>
  );
}

function Settings() {
  const [d, setD] = useState(null); const [msg, setMsg] = useState(null);
  useEffect(() => { api('/api/admin/partners/settings').then(setD).catch(() => {}); }, []);
  if (!d) return <p className="text-slate-500">Cargando…</p>;
  const s = d.settings; const set = (k, v) => setD({ ...d, settings: { ...s, [k]: v } });
  async function save() { try { const r = await api('/api/admin/partners/settings', { method: 'PUT', body: { ...s, plan_rates: s.plan_rates } }); setD({ ...d, settings: r.settings }); setMsg({ ok: true, t: 'Guardado. Solo afecta a nuevos referidos y comisiones futuras.' }); } catch (e) { setMsg({ ok: false, t: e.message }); } }
  const N = (k, l, mul = 1) => <Field label={l}><input type="number" className={inputCls} value={mul === 1 ? s[k] : (s[k] || 0) / mul} onChange={(e) => set(k, mul === 1 ? e.target.value : Math.round(Number(e.target.value) * mul))} data-testid={`sa-p-set-${k}`} /></Field>;
  const T = (k, l) => <Field label={l}><textarea rows={3} className={inputCls} value={s[k] || ''} onChange={(e) => set(k, e.target.value)} /></Field>;
  return (
    <div className="max-w-4xl space-y-5">
      <section className="grid gap-3 rounded-2xl border bg-white p-4 sm:grid-cols-3">
        <h2 className="font-semibold sm:col-span-3">Comisiones</h2>
        <Field label="Nombre del programa"><input className={inputCls} value={s.program_name || ''} onChange={(e) => set('program_name', e.target.value)} /></Field>
        {N('commission_rate', '% comisión predeterminado')}{N('duration_months', 'Duración (meses por cliente)')}
        <Field label="Modelo"><select className={inputCls} value={s.model} onChange={(e) => set('model', e.target.value)}><option value="recurring">Recurrente</option><option value="one_time">Única (primer pago)</option></select></Field>
        <Field label="Liquidación"><select className={inputCls} value={s.payout_frequency} onChange={(e) => set('payout_frequency', e.target.value)}><option value="monthly">Mensual</option><option value="quarterly">Trimestral</option><option value="on_request">A petición</option></select></Field>
        {N('min_payout_cents', 'Mínimo para cobrar (€)', 100)}{N('hold_days', 'Retención / validación (días)')}{N('attribution_days', 'Ventana de atribución (días)')}
        <Field label="% plan Pro (vacío = general)"><input type="number" className={inputCls} value={s.plan_rates?.plan_pro ?? ''} onChange={(e) => set('plan_rates', { ...s.plan_rates, plan_pro: e.target.value })} /></Field>
        <Field label="% plan Business (vacío = general)"><input type="number" className={inputCls} value={s.plan_rates?.plan_business ?? ''} onChange={(e) => set('plan_rates', { ...s.plan_rates, plan_business: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-sm sm:col-span-3"><input type="checkbox" checked={s.require_tax_data !== false} onChange={(e) => set('require_tax_data', e.target.checked)} />Exigir datos fiscales completos antes de liquidar</label>
      </section>
      <section className="grid gap-3 rounded-2xl border bg-white p-4 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">Políticas y legal</h2>
        {T('cancellation_policy', 'Cancelaciones')}{T('refund_policy', 'Devoluciones')}{T('failed_payment_policy', 'Impagos y pagos fallidos')}{T('returning_customer_policy', 'Clientes que vuelven a contratar')}{T('attribution_policy', 'Política de atribución')}{T('fraud_policy', 'Política antifraude')}
        <div className="sm:col-span-2">{T('terms_text', 'Términos y condiciones del programa')}</div>
        <Field label="Versión de los términos"><input className={inputCls} value={s.terms_version || ''} onChange={(e) => set('terms_version', e.target.value)} /></Field>
      </section>
      {msg && <p className={`rounded-lg p-3 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>{msg.t}</p>}
      <button onClick={save} className="rounded-xl bg-indigo-600 px-5 py-2 font-semibold text-white" data-testid="sa-p-settings-save">Guardar configuración</button>
      <h3 className="font-semibold">Historial de cambios</h3>
      <ul className="space-y-1 text-xs text-slate-600">{d.history.map((h) => <li key={h.id}>{new Date(h.created_at).toLocaleString('es-ES')} · {Object.keys(h.after || {}).map((k) => `${k}: ${JSON.stringify(h.before?.[k])} → ${JSON.stringify(h.after[k])}`).join(' · ')}</li>)}</ul>
    </div>
  );
}

function Reports() {
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const q = new URLSearchParams(Object.entries({ from, to }).filter(([, v]) => v)).toString();
  return (
    <div className="space-y-4">
      <Filters from={from} setFrom={setFrom} to={to} setTo={setTo} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[['partners', 'Listado de partners'], ['referrals', 'Clientes referidos'], ['conversions', 'Conversiones'], ['commissions', 'Comisiones'], ['payouts', 'Pagos'], ['by_period', 'Resultados por periodo'], ['by_partner', 'Resultados por partner']].map(([k, l]) => (
          <a key={k} href={`/api/admin/partners/export/${k}?${q}`} className="rounded-2xl border bg-white p-4 text-sm font-medium hover:border-indigo-300" data-testid={`sa-p-export-${k}`}>{l}<span className="block text-xs font-normal text-slate-500">CSV compatible con Excel</span></a>
        ))}
      </div>
    </div>
  );
}

function Audit() {
  const [rows, setRows] = useState(null);
  useEffect(() => { api('/api/admin/partners/audit').then((d) => setRows(d.audit)).catch(() => setRows([])); }, []);
  if (!rows) return <p className="text-slate-500">Cargando…</p>;
  return <Table rows={rows} cols={[{ k: 'created_at', t: 'Fecha', r: (r) => new Date(r.created_at).toLocaleString('es-ES') }, { k: 'actor_role', t: 'Rol' }, { k: 'action', t: 'Acción' }, { k: 'entity', t: 'Entidad', r: (r) => `${r.entity || ''} ${r.entity_id ? `· ${String(r.entity_id).slice(0, 8)}` : ''}` }, { k: 'd', t: 'Cambios', r: (r) => <span className="text-xs">{r.before ? `${JSON.stringify(r.before).slice(0, 80)} → ` : ''}{JSON.stringify(r.after || {}).slice(0, 120)}</span> }]} />;
}
