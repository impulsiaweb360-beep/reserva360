'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { api, Field, inputCls } from '@/components/partners/ui';

const PROMO = ['Web o blog', 'Redes sociales', 'Consultoría / agencia', 'Proveedor del sector', 'Email / newsletter', 'Contactos profesionales', 'Otro'];

export default function PartnerAuth() {
  const router = useRouter();
  const [tab, setTab] = useState('apply');
  const [f, setF] = useState({ partner_type: 'individual', promo_method: PROMO[0] });
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  async function submit(e) {
    e.preventDefault(); setBusy(true); setMsg(null); setErrors({});
    try {
      if (tab === 'login') {
        await api('/api/partners/login', { method: 'POST', body: { email: f.email, password: f.password } });
        router.push('/partners/panel'); return;
      }
      await api('/api/partners/apply', { method: 'POST', body: f });
      setMsg({ ok: true, t: 'Solicitud enviada. Te hemos enviado un email para confirmar tu cuenta; cuando la revisemos te avisaremos. Mientras, puedes iniciar sesión para ver su estado.' });
      setTab('done');
    } catch (err) {
      setErrors(err.data?.errors || {}); setMsg({ ok: false, t: err.message });
    } finally { setBusy(false); }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-lg" data-testid="partner-auth">
      <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
        {[['apply', 'Crear cuenta de partner'], ['login', 'Iniciar sesión']].map(([k, l]) => (
          <button key={k} type="button" onClick={() => { setTab(k); setMsg(null); }} data-testid={`partner-tab-${k}`}
            className={`rounded-lg px-3 py-2 ${tab === k || (tab === 'done' && k === 'apply') ? 'bg-white text-indigo-700 shadow' : 'text-slate-600'}`}>{l}</button>
        ))}
      </div>
      {msg && <p className={`mt-4 rounded-lg p-3 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`} data-testid="partner-auth-msg">{msg.t}</p>}
      {tab !== 'done' && (
        <form onSubmit={submit} className="mt-5 space-y-3" noValidate>
          {tab === 'apply' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Nombre y apellidos *" error={errors.full_name}><input className={inputCls} value={f.full_name || ''} onChange={set('full_name')} data-testid="pa-full-name" /></Field>
                <Field label="Empresa o nombre comercial"><input className={inputCls} value={f.company || ''} onChange={set('company')} /></Field>
              </div>
            </>
          )}
          <Field label="Email *" error={errors.email} hint={tab === 'apply' ? 'Distinto al de tu cuenta de negocio, si la tienes' : null}><input type="email" autoComplete="email" className={inputCls} value={f.email || ''} onChange={set('email')} data-testid="pa-email" /></Field>
          <Field label="Contraseña *" error={errors.password}><input type="password" autoComplete={tab === 'apply' ? 'new-password' : 'current-password'} className={inputCls} value={f.password || ''} onChange={set('password')} data-testid="pa-password" /></Field>
          {tab === 'apply' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Teléfono"><input className={inputCls} value={f.phone || ''} onChange={set('phone')} /></Field>
                <Field label="País *" error={errors.country}><input className={inputCls} value={f.country || ''} onChange={set('country')} placeholder="España" data-testid="pa-country" /></Field>
                <Field label="Página web"><input className={inputCls} value={f.website || ''} onChange={set('website')} /></Field>
                <Field label="Redes sociales"><input className={inputCls} value={f.socials || ''} onChange={set('socials')} placeholder="@usuario, enlaces…" /></Field>
                <Field label="Tipo de partner"><select className={inputCls} value={f.partner_type} onChange={set('partner_type')}><option value="individual">Particular / autónomo</option><option value="company">Empresa</option></select></Field>
                <Field label="Método de promoción"><select className={inputCls} value={f.promo_method} onChange={set('promo_method')}>{PROMO.map((p) => <option key={p}>{p}</option>)}</select></Field>
              </div>
              <Field label="¿Cómo promocionarás Reserva360? *" error={errors.promo_description}><textarea rows={3} className={inputCls} value={f.promo_description || ''} onChange={set('promo_description')} data-testid="pa-promo" /></Field>
              <details className="rounded-lg border border-slate-200 p-3 text-sm">
                <summary className="cursor-pointer font-medium text-slate-700">Datos fiscales (opcional ahora, necesarios para cobrar)</summary>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field label="Nombre o razón social"><input className={inputCls} value={f.tax_name || ''} onChange={set('tax_name')} /></Field>
                  <Field label="NIF / CIF / VAT"><input className={inputCls} value={f.tax_id || ''} onChange={set('tax_id')} /></Field>
                </div>
                <div className="mt-3"><Field label="Dirección fiscal"><input className={inputCls} value={f.tax_address || ''} onChange={set('tax_address')} /></Field></div>
              </details>
              <input type="text" tabIndex={-1} autoComplete="off" className="hidden" value={f.company_website || ''} onChange={set('company_website')} aria-hidden="true" />
              <label className="flex gap-2 text-xs text-slate-600">
                <input type="checkbox" checked={!!f.accept_terms} onChange={set('accept_terms')} data-testid="pa-terms" />
                <span>Acepto las condiciones del programa descritas en esta página y la <a href="/privacidad" className="underline" target="_blank">política de privacidad</a>. *</span>
              </label>
              {errors.accept_terms && <p className="text-xs text-rose-600">{errors.accept_terms}</p>}
            </>
          )}
          <button type="submit" disabled={busy} data-testid="pa-submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}{tab === 'login' ? 'Entrar a mi panel' : 'Enviar solicitud'}
          </button>
          {tab === 'login' && <p className="text-center text-xs text-slate-500">¿Has olvidado la contraseña? <a href="/auth/forgot-password" className="underline">Recupérala aquí</a></p>}
        </form>
      )}
    </div>
  );
}
