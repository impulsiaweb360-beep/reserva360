'use client';

// Panel privado del partner. Todos los datos vienen del backend, que solo devuelve los del partner con sesión.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Users, UserPlus, BadgeEuro, Percent, Clock, CheckCircle2, Wallet, TrendingUp, Copy, LogOut, Menu, Download } from 'lucide-react';
import { api, eur, fdate, StatusBadge, StatCard, Table, Field, inputCls, Filters } from '@/components/partners/ui';

const TABS = [['resumen', 'Resumen'], ['enlaces', 'Mi enlace'], ['referidos', 'Referidos'], ['comisiones', 'Comisiones'], ['pagos', 'Pagos'], ['materiales', 'Materiales'], ['perfil', 'Perfil']];
const PAGES = [['/', 'Inicio'], ['/partners', 'Programa de partners'], ['/asistente-virtual-reservas-whatsapp', 'Asistente de WhatsApp'], ['/software-reservas-barberias', 'Barberías'], ['/programa-citas-peluquerias', 'Peluquerías'], ['/software-reservas-centros-estetica', 'Centros de estética'], ['/software-reservas-fisioterapeutas', 'Fisioterapeutas'], ['/software-gestion-clinicas', 'Clínicas'], ['/blog', 'Blog'], ['/auth/signup', 'Registro directo']];

export default function PartnerPanel() {
  const [tab, setTabState] = useState('resumen');
  const [me, setMe] = useState(null);
  const [err, setErr] = useState(null);
  const [menu, setMenu] = useState(false);
  const setTab = (t, extra = {}) => { setTabState(t); setMenu(false); window.history.replaceState(null, '', `?tab=${t}`); window.__ptFilter = extra; };
  const loadMe = useCallback(() => api('/api/partners/me').then(setMe).catch((e) => setErr(e)), []);
  useEffect(() => { const t = new URLSearchParams(window.location.search).get('tab'); if (t) setTabState(t); loadMe(); }, [loadMe]);

  if (err?.status === 401 || err?.status === 403) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border bg-white p-6 text-center">
          <p className="font-semibold">{err.message}</p>
          <Link href="/partners#acceso" className="mt-4 inline-flex rounded-xl bg-indigo-600 px-5 py-2 font-semibold text-white">Ir al acceso de partners</Link>
        </div>
      </div>
    );
  }
  if (!me) return <div className="flex min-h-screen items-center justify-center text-slate-500">Cargando…</div>;
  const p = me.partner;
  const approved = p.status === 'approved' || p.status === 'suspended';
  const visibleTabs = approved ? TABS : TABS.filter(([k]) => k === 'perfil' || k === 'resumen');

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b bg-white">
        <div className="container mx-auto flex items-center justify-between px-4 py-3">
          <Link href="/" className="text-lg font-bold">Reserva<span className="text-emerald-500">360</span> <span className="text-sm font-medium text-indigo-600">Partners</span></Link>
          <nav className="hidden gap-1 md:flex">
            {visibleTabs.map(([k, l]) => <button key={k} onClick={() => setTab(k)} data-testid={`pt-tab-${k}`} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === k ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`}>{l}</button>)}
          </nav>
          <div className="flex items-center gap-2">
            <a href="/partners/salir" className="hidden items-center gap-1 text-sm text-slate-600 hover:text-slate-900 md:flex"><LogOut className="h-4 w-4" />Salir</a>
            <button className="md:hidden" onClick={() => setMenu(!menu)} aria-label="Menú"><Menu className="h-6 w-6" /></button>
          </div>
        </div>
        {menu && (
          <nav className="grid gap-1 border-t px-4 py-2 md:hidden">
            {visibleTabs.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-3 py-2 text-left text-sm ${tab === k ? 'bg-indigo-50 text-indigo-700' : ''}`}>{l}</button>)}
            <a href="/partners/salir" className="px-3 py-2 text-sm text-slate-600">Salir</a>
          </nav>
        )}
      </header>
      <main className="container mx-auto px-4 py-6">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">Hola, {p.full_name.split(' ')[0]}</h1>
          <StatusBadge s={p.status} />{p.code && <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-xs">{p.code}</span>}
        </div>
        {!approved && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900" data-testid="pt-pending">
            {p.status === 'pending' && 'Tu solicitud está en revisión. Te avisaremos por email cuando esté aprobada. Mientras, puedes completar tu perfil y tus datos fiscales.'}
            {p.status === 'info_requested' && 'Necesitamos algo más de información sobre tu solicitud. Revisa tu email o completa tu perfil.'}
            {p.status === 'rejected' && 'Tu solicitud no ha sido aprobada. Si crees que es un error, escríbenos.'}
            {p.status === 'blocked' && 'Tu cuenta de partner está bloqueada.'}
          </div>
        )}
        {p.status === 'suspended' && <div className="mb-6 rounded-2xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-900">Tu cuenta está suspendida: puedes consultar tus datos, pero no se generan nuevas comisiones ni puedes solicitar cobros.</div>}
        {tab === 'resumen' && approved && <Summary setTab={setTab} me={me} />}
        {tab === 'enlaces' && approved && <Links code={p.code} />}
        {tab === 'referidos' && approved && <Referrals />}
        {tab === 'comisiones' && approved && <Commissions />}
        {tab === 'pagos' && approved && <Payouts me={me} setTab={setTab} />}
        {tab === 'materiales' && approved && <Creatives code={p.code} />}
        {(tab === 'perfil' || (!approved && tab !== 'perfil')) && <Profile me={me} onSaved={loadMe} />}
      </main>
    </div>
  );
}

function Summary({ setTab, me }) {
  const [s, setS] = useState(null);
  useEffect(() => { api('/api/partners/summary').then(setS).catch(() => {}); }, []);
  if (!s) return <p className="text-slate-500">Cargando…</p>;
  const b = s.balances;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5" data-testid="pt-summary">
        <StatCard label="Referidos" value={s.referrals} hint={`${s.clicks} clics en tu enlace`} icon={Users} onClick={() => setTab('referidos')} testid="pt-card-referrals" />
        <StatCard label="Registrados" value={s.registered} icon={UserPlus} onClick={() => setTab('referidos')} />
        <StatCard label="Clientes de pago activos" value={s.active_paying} icon={CheckCircle2} onClick={() => setTab('referidos')} />
        <StatCard label="Conversiones" value={s.conversions} icon={TrendingUp} onClick={() => setTab('referidos')} />
        <StatCard label="Tasa de conversión" value={`${s.conversion_rate} %`} icon={Percent} onClick={() => setTab('referidos')} />
        <StatCard label="Comisión generada" value={eur(b.generated)} icon={BadgeEuro} onClick={() => setTab('comisiones')} />
        <StatCard label="Pendiente" value={eur(b.pending)} hint={`Retención de ${me.program.hold_days} días`} icon={Clock} onClick={() => setTab('comisiones')} />
        <StatCard label="Aprobada" value={eur(b.approved)} icon={CheckCircle2} onClick={() => setTab('comisiones')} />
        <StatCard label="Pagada" value={eur(b.paid)} icon={Wallet} onClick={() => setTab('pagos')} />
        <StatCard label="Disponible para cobrar" value={eur(b.available)} hint={`Mínimo ${eur(me.program.min_payout_cents)}`} icon={Wallet} onClick={() => setTab('pagos')} />
      </div>
      <div className="rounded-2xl border bg-white p-5 text-sm text-slate-600">
        Tus condiciones: <b>{me.terms.rate} %</b> durante <b>{me.terms.duration_months} meses</b> por cliente{Object.keys(me.terms.plan_rates || {}).length > 0 && <> (por plan: {Object.entries(me.terms.plan_rates).map(([k, v]) => `${k.replace('plan_', '')} ${v} %`).join(', ')})</>}.
        Las comisiones solo se generan con pagos confirmados por Stripe.
      </div>
    </div>
  );
}

function Links({ code }) {
  const [page, setPage] = useState('/');
  const [custom, setCustom] = useState('');
  const [copied, setCopied] = useState('');
  const base = typeof window !== 'undefined' ? window.location.origin : '';
  const build = (path) => { const u = new URL(path || '/', base); u.searchParams.set('ref', code); return u.toString(); };
  const copy = (t) => { navigator.clipboard?.writeText(t); setCopied(t); setTimeout(() => setCopied(''), 1500); };
  const main = build('/');
  let customUrl = '';
  try { if (custom) { const u = new URL(custom, base); if (u.origin === base) customUrl = build(u.pathname + u.search); } } catch { /* */ }
  const Row = ({ url, testid }) => (
    <div className="flex flex-col gap-2 sm:flex-row">
      <input readOnly value={url} className={`${inputCls} font-mono`} data-testid={testid} />
      <button onClick={() => copy(url)} className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"><Copy className="h-4 w-4" />{copied === url ? 'Copiado' : 'Copiar'}</button>
    </div>
  );
  return (
    <div className="max-w-3xl space-y-6">
      <section className="rounded-2xl border bg-white p-5"><h2 className="font-semibold">Tu enlace principal</h2><div className="mt-3"><Row url={main} testid="pt-main-link" /></div></section>
      <section className="rounded-2xl border bg-white p-5">
        <h2 className="font-semibold">Enlace a otra página</h2>
        <select className={`${inputCls} mt-3`} value={page} onChange={(e) => setPage(e.target.value)}>{PAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <div className="mt-3"><Row url={build(page)} /></div>
        <p className="mt-4 text-sm text-slate-600">O pega cualquier dirección de reserva360.es:</p>
        <input className={`${inputCls} mt-2`} placeholder={`${base}/blog/...`} value={custom} onChange={(e) => setCustom(e.target.value)} />
        {custom && (customUrl ? <div className="mt-3"><Row url={customUrl} /></div> : <p className="mt-2 text-xs text-rose-600">Solo se admiten páginas de Reserva360.</p>)}
      </section>
    </div>
  );
}

function Referrals() {
  const [rows, setRows] = useState(null);
  useEffect(() => { api('/api/partners/referrals').then((d) => setRows(d.referrals)).catch(() => setRows([])); }, []);
  if (!rows) return <p className="text-slate-500">Cargando…</p>;
  return (
    <Table testid="pt-referrals" rows={rows} empty="Todavía no tienes referidos. Comparte tu enlace para empezar." cols={[
      { k: 'client', t: 'Cliente', r: (r) => <span className="font-mono text-xs">{r.client}</span> }, { k: 'registered_at', t: 'Registro', r: (r) => fdate(r.registered_at) },
      { k: 'first_paid_at', t: '1.ª conversión', r: (r) => fdate(r.first_paid_at) }, { k: 'plan', t: 'Plan', r: (r) => (r.plan || '').replace('plan_', '') || '—' },
      { k: 'subscription_status', t: 'Suscripción', r: (r) => (r.subscription_status ? <StatusBadge s={r.subscription_status} /> : 'Sin suscripción') },
      { k: 'last_amount_cents', t: 'Importe', r: (r) => (r.last_amount_cents ? eur(r.last_amount_cents) : '—') }, { k: 'commission_cents', t: 'Comisión acumulada', r: (r) => eur(r.commission_cents) },
      { k: 'months_left', t: 'Meses restantes' }, { k: 'status', t: 'Estado', r: (r) => <StatusBadge s={r.status} /> },
    ]} />
  );
}

function Commissions() {
  const [rows, setRows] = useState(null);
  const [status, setStatus] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  useEffect(() => {
    const q = new URLSearchParams(Object.entries({ status, from, to }).filter(([, v]) => v));
    api(`/api/partners/commissions?${q}`).then((d) => setRows(d.commissions)).catch(() => setRows([]));
  }, [status, from, to]);
  return (
    <div className="space-y-4">
      <Filters status={status} setStatus={setStatus} from={from} setFrom={setFrom} to={to} setTo={setTo} statuses={[['pending', 'Pendientes'], ['approved', 'Aprobadas'], ['paid', 'Pagadas'], ['rejected', 'Rechazadas'], ['reversed', 'Revertidas']]} />
      {rows && (
        <Table testid="pt-commissions" rows={rows} empty="Sin comisiones con estos filtros" cols={[
          { k: 'created_at', t: 'Fecha', r: (r) => fdate(r.created_at) }, { k: 'client', t: 'Cliente', r: (r) => <span className="font-mono text-xs">{r.client}</span> },
          { k: 'concept', t: 'Concepto' }, { k: 'period', t: 'Periodo', r: (r) => (r.period_start ? `${fdate(r.period_start)} – ${fdate(r.period_end)}` : '—') },
          { k: 'base', t: 'Base neta', r: (r) => (r.base_cents ? `${eur(r.base_cents)} · ${r.rate} %` : '—') },
          { k: 'amount_cents', t: 'Importe', r: (r) => <b className={r.amount_cents < 0 ? 'text-rose-600' : ''}>{eur(r.amount_cents)}</b> },
          { k: 'status', t: 'Estado', r: (r) => <div><StatusBadge s={r.status} />{r.status === 'pending' && r.hold_until && <div className="mt-1 text-xs text-slate-500">Se aprueba el {fdate(r.hold_until)}</div>}</div> },
        ]} />
      )}
    </div>
  );
}

function Payouts({ me, setTab }) {
  const [d, setD] = useState(null); const [msg, setMsg] = useState(null); const [busy, setBusy] = useState(false);
  const load = () => api('/api/partners/payouts').then(setD).catch(() => {});
  useEffect(() => { load(); }, []);
  if (!d) return <p className="text-slate-500">Cargando…</p>;
  const b = d.balances;
  const can = !b.open_request && b.available >= d.min_payout_cents && d.missing_for_payout.length === 0 && me.partner.status === 'approved';
  async function request() {
    setBusy(true); setMsg(null);
    try { const r = await api('/api/partners/payouts/request', { method: 'POST' }); setMsg({ ok: true, t: `Solicitud de ${eur(r.amount_cents)} enviada.` }); load(); }
    catch (e) { setMsg({ ok: false, t: e.message + (e.data?.missing ? `: ${e.data.missing.join(', ')}` : '') }); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Saldo disponible" value={eur(b.available)} /><StatCard label="Pendiente de aprobación" value={eur(b.pending)} />
        <StatCard label="En solicitud" value={eur(b.in_request)} /><StatCard label="Total cobrado" value={eur(b.paid)} />
      </div>
      <div className="rounded-2xl border bg-white p-5">
        <h2 className="font-semibold">Solicitar cobro</h2>
        <p className="mt-1 text-sm text-slate-600">Mínimo {eur(d.min_payout_cents)} aprobados. Pago por {me.partner.payout_method === 'paypal' ? 'PayPal' : 'transferencia bancaria'} tras la revisión.</p>
        {d.missing_for_payout.length > 0 && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Para cobrar completa: {d.missing_for_payout.join(', ')}. <button className="underline" onClick={() => setTab('perfil')}>Ir a mi perfil</button></p>}
        {b.open_request && <p className="mt-3 text-sm text-slate-600">Tienes una solicitud de {eur(b.open_request.amount_cents)} en curso (<StatusBadge s={b.open_request.status} />).</p>}
        {msg && <p className={`mt-3 rounded-lg p-3 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>{msg.t}</p>}
        <button disabled={!can || busy} onClick={request} data-testid="pt-request-payout" className="mt-4 rounded-xl bg-indigo-600 px-5 py-2 font-semibold text-white disabled:opacity-50">Solicitar cobro de {eur(b.available)}</button>
      </div>
      <h2 className="font-semibold">Historial</h2>
      <Table rows={d.requests} empty="Sin solicitudes de cobro" cols={[
        { k: 'created_at', t: 'Fecha', r: (r) => fdate(r.created_at) }, { k: 'amount_cents', t: 'Importe', r: (r) => eur(r.amount_cents) },
        { k: 'method', t: 'Método', r: (r) => d.payouts.find((x) => x.request_id === r.id)?.method || (me.partner.payout_method === 'paypal' ? 'PayPal' : 'Transferencia') },
        { k: 'ref', t: 'Referencia', r: (r) => d.payouts.find((x) => x.request_id === r.id)?.reference || '—' },
        { k: 'status', t: 'Estado', r: (r) => <div><StatusBadge s={r.status} />{r.reason && <div className="mt-1 text-xs text-slate-500">{r.reason}</div>}</div> },
      ]} />
    </div>
  );
}

function Creatives({ code }) {
  const [rows, setRows] = useState(null); const [copied, setCopied] = useState('');
  useEffect(() => { api('/api/partners/creatives').then((d) => setRows(d.creatives)).catch(() => setRows([])); }, []);
  if (!rows) return <p className="text-slate-500">Cargando…</p>;
  if (!rows.length) return <p className="rounded-2xl border bg-white p-6 text-slate-500">Todavía no hay materiales publicados.</p>;
  const withRef = (t) => String(t || '').replaceAll('{ENLACE}', `${window.location.origin}/?ref=${code}`).replaceAll('{CODIGO}', code);
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {rows.map((c) => (
        <div key={c.id} className="flex flex-col rounded-2xl border bg-white p-4">
          <span className="text-xs font-medium uppercase text-indigo-600">{c.kind}</span>
          <h3 className="mt-1 font-semibold">{c.title}</h3>
          {c.url && ['banner', 'image', 'logo', 'creative'].includes(c.kind) && <img src={c.url} alt={c.title} className="mt-3 max-h-40 rounded-lg border object-contain" loading="lazy" />}
          {c.description && <p className="mt-2 text-sm text-slate-600">{c.description}</p>}
          {c.text_content && <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs">{withRef(c.text_content)}</pre>}
          <div className="mt-auto flex gap-2 pt-3">
            {c.url && <a href={c.url} download target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm"><Download className="h-4 w-4" />Descargar / abrir</a>}
            {c.text_content && <button onClick={() => { navigator.clipboard?.writeText(withRef(c.text_content)); setCopied(c.id); }} className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm"><Copy className="h-4 w-4" />{copied === c.id ? 'Copiado' : 'Copiar texto'}</button>}
          </div>
        </div>
      ))}
    </div>
  );
}

function Profile({ me, onSaved }) {
  const p = me.partner;
  const [f, setF] = useState({ ...p, payout_details: { ...(p.payout_details || {}) } });
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const setPd = (k) => (e) => setF((x) => ({ ...x, payout_details: { ...x.payout_details, [k]: e.target.value } }));
  async function save(e) {
    e.preventDefault(); setMsg(null);
    try { const r = await api('/api/partners/profile', { method: 'PUT', body: { ...f, accept_terms: !p.terms_accepted_at ? f.accept_terms === true : undefined } }); setMsg({ ok: true, t: r.missing_for_payout.length ? `Guardado. Para cobrar falta: ${r.missing_for_payout.join(', ')}` : 'Guardado. Tus datos de cobro están completos.' }); onSaved(); }
    catch (err) { setMsg({ ok: false, t: err.message }); }
  }
  const F = (k, l, extra = {}) => <Field label={l}><input className={inputCls} value={f[k] || ''} onChange={set(k)} {...extra} /></Field>;
  return (
    <form onSubmit={save} className="max-w-3xl space-y-6" data-testid="pt-profile">
      <section className="grid gap-3 rounded-2xl border bg-white p-5 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">Datos personales y comerciales</h2>
        {F('full_name', 'Nombre y apellidos')}{F('company', 'Empresa')}{F('phone', 'Teléfono')}{F('country', 'País de residencia')}{F('website', 'Web')}{F('socials', 'Redes sociales')}
        <Field label="Email"><input className={`${inputCls} bg-slate-50`} value={p.email} readOnly /></Field>
        <Field label="Tipo"><select className={inputCls} value={f.partner_type} onChange={set('partner_type')}><option value="individual">Particular / autónomo</option><option value="company">Empresa</option></select></Field>
      </section>
      <section className="grid gap-3 rounded-2xl border bg-white p-5 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">Datos fiscales</h2>
        {F('tax_name', 'Nombre o razón social')}{F('tax_id', 'NIF / CIF / VAT')}
        <div className="sm:col-span-2">{F('tax_address', 'Dirección fiscal')}</div>
      </section>
      <section className="grid gap-3 rounded-2xl border bg-white p-5 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">Datos de cobro</h2>
        <Field label="Método"><select className={inputCls} value={f.payout_method || ''} onChange={set('payout_method')}><option value="">Elige…</option><option value="bank_transfer">Transferencia bancaria</option><option value="paypal">PayPal</option></select></Field>
        {f.payout_method === 'bank_transfer' && <><Field label="Titular"><input className={inputCls} value={f.payout_details.holder || ''} onChange={setPd('holder')} /></Field><Field label="IBAN"><input className={inputCls} value={f.payout_details.iban || ''} onChange={setPd('iban')} /></Field></>}
        {f.payout_method === 'paypal' && <Field label="Email de PayPal"><input className={inputCls} value={f.payout_details.paypal_email || ''} onChange={setPd('paypal_email')} /></Field>}
      </section>
      {!p.terms_accepted_at && <label className="flex gap-2 text-sm"><input type="checkbox" onChange={(e) => setF((x) => ({ ...x, accept_terms: e.target.checked }))} />Acepto las condiciones del programa (versión {me.program.policies.terms_version}).</label>}
      {msg && <p className={`rounded-lg p-3 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>{msg.t}</p>}
      <button className="rounded-xl bg-indigo-600 px-5 py-2 font-semibold text-white" data-testid="pt-profile-save">Guardar</button>
      <details className="rounded-2xl border bg-white p-5 text-sm text-slate-600">
        <summary className="cursor-pointer font-semibold text-slate-800">Condiciones y políticas del programa</summary>
        {Object.entries({ Atribución: me.program.policies.attribution, Cancelaciones: me.program.policies.cancellation, Devoluciones: me.program.policies.refund, 'Pagos fallidos': me.program.policies.failed, 'Clientes que vuelven': me.program.policies.returning, Antifraude: me.program.policies.fraud, Términos: me.program.policies.terms }).filter(([, v]) => v).map(([k, v]) => <p key={k} className="mt-3"><b>{k}.</b> {v}</p>)}
      </details>
    </form>
  );
}
