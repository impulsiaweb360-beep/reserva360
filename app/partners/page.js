import Link from 'next/link';
import { Check, Link2, BarChart3, Wallet, Repeat, ShieldCheck, Clock } from 'lucide-react';
import MarketingHeader from '@/components/marketing/MarketingHeader';
import MarketingFooter from '@/components/marketing/MarketingFooter';
import JsonLd, { breadcrumbLd, faqLd } from '@/components/marketing/JsonLd';
import Faq from '@/components/marketing/Faq';
import { pageMetadata } from '@/lib/site';
import PartnerAuth from '@/components/partners/PartnerAuth';

export const metadata = pageMetadata({
  title: 'Programa de partners y afiliados | Reserva360',
  description: 'Recomienda Reserva360 con tu enlace y gana un 20 % recurrente durante 12 meses por cada negocio que contrate. Solicita tu acceso de partner.',
  path: '/partners',
});

const FAQS = [
  { q: '¿Cuánto gano por cada cliente?', a: 'Un 20 % del importe neto que paga cada negocio que traigas (sin IVA, tras descuentos y devoluciones), en cada pago durante sus primeros 12 meses de suscripción.' },
  { q: '¿Cuándo se genera una comisión?', a: 'Solo cuando Stripe, nuestra pasarela de pago, confirma un cobro real. Las pruebas gratuitas, los pagos fallidos y las facturas anuladas no generan comisión.' },
  { q: '¿Cuánto dura la atribución?', a: 'Si alguien entra con tu enlace y crea su negocio en los 90 días siguientes, queda vinculado a ti. Cuenta el último enlace de partner que usó antes de registrarse, y después nunca se reasigna.' },
  { q: '¿Cuándo y cómo cobro?', a: 'Cada comisión se aprueba 30 días después del pago del cliente. Cuando tengas al menos 50 € aprobados y tus datos fiscales completos, solicitas el cobro desde tu panel y te lo pagamos por transferencia o PayPal.' },
  { q: '¿Puedo ser partner si ya uso Reserva360 en mi negocio?', a: 'Sí, pero con un email distinto al de tu cuenta de negocio. No se pueden generar comisiones sobre tu propio negocio.' },
  { q: '¿Quién puede ser partner?', a: 'Consultores, agencias, creadores de contenido, proveedores del sector y cualquier persona o empresa que trabaje con negocios con cita previa. Revisamos cada solicitud.' },
];

export default function PartnersPage() {
  return (
    <>
      <JsonLd data={[breadcrumbLd([{ name: 'Inicio', path: '/' }, { name: 'Partners', path: '/partners' }]), faqLd(FAQS)]} />
      <MarketingHeader />
      <main>
        <section className="bg-gradient-to-b from-indigo-50 to-white">
          <div className="container mx-auto grid gap-10 px-4 py-14 md:px-6 md:py-20 lg:grid-cols-[1.1fr_1fr] [&>*]:min-w-0">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">Reserva360 Partners</p>
              <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-slate-900 md:text-5xl">Recomienda Reserva360 y gana un 20 % recurrente</h1>
              <p className="mt-5 text-lg leading-relaxed text-slate-600">
                Comparte tu enlace con peluquerías, clínicas, centros de estética y otros negocios con cita. Por cada negocio que contrate,
                cobras el 20 % de lo que pague durante sus primeros 12 meses.
              </p>
              <ul className="mt-6 space-y-2 text-slate-700">
                {['20 % de cada pago durante 12 meses por cliente', 'Atribución de 90 días desde el clic', 'Panel con referidos, comisiones y cobros en tiempo real', 'Materiales promocionales listos para usar'].map((t) => (
                  <li key={t} className="flex gap-2"><Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />{t}</li>
                ))}
              </ul>
            </div>
            <div id="acceso"><PartnerAuth /></div>
          </div>
        </section>

        <section className="container mx-auto px-4 py-16 md:px-6" aria-labelledby="como">
          <h2 id="como" className="text-3xl font-bold tracking-tight">Cómo funciona</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {[
              [ShieldCheck, '1. Solicita tu acceso', 'Rellena el formulario. Revisamos tu solicitud y te avisamos.'],
              [Link2, '2. Comparte tu enlace', 'Al aprobarte recibes un enlace único (reserva360.es/?ref=TUCODIGO) y puedes crear enlaces a cualquier página.'],
              [Repeat, '3. Tus clientes contratan', 'Cuando un negocio paga Pro o Business, generas el 20 % de cada pago durante 12 meses.'],
              [Wallet, '4. Cobra', 'Con 50 € aprobados solicitas el cobro desde tu panel. Pagamos por transferencia o PayPal.'],
            ].map(([I, t, d]) => (
              <div key={t} className="rounded-2xl border border-slate-200 bg-white p-5">
                <I className="h-6 w-6 text-indigo-600" aria-hidden="true" />
                <h3 className="mt-3 font-semibold">{t}</h3>
                <p className="mt-2 text-sm text-slate-600">{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-slate-50 py-16" aria-labelledby="condiciones">
          <div className="container mx-auto grid gap-8 px-4 md:px-6 lg:grid-cols-2 [&>*]:min-w-0">
            <div>
              <h2 id="condiciones" className="text-3xl font-bold tracking-tight">Condiciones claras</h2>
              <div className="mt-6 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <tbody className="divide-y rounded-2xl bg-white">
                    {[['Comisión', '20 % del importe neto cobrado (sin IVA)'], ['Duración', '12 mensualidades válidas por cliente (un pago anual cuenta como 12)'], ['Modelo', 'Recurrente, liquidación mensual'], ['Retención', '30 días desde cada pago, por posibles devoluciones'], ['Cobro mínimo', '50 €'], ['Atribución', 'Último clic de partner, ventana de 90 días']].map(([k, v]) => (
                      <tr key={k}><th className="w-40 px-4 py-3 font-semibold text-slate-800">{k}</th><td className="px-4 py-3 text-slate-600">{v}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-4 text-xs text-slate-500">Las condiciones vigentes en el momento de atribuir un cliente se mantienen para ese cliente. Ejemplo: un negocio que paga Pro a 19,99 € + IVA genera 4,00 € al mes durante 12 meses.</p>
            </div>
            <div>
              <h2 className="text-3xl font-bold tracking-tight">Reglas del programa</h2>
              <ul className="mt-6 space-y-3 text-sm text-slate-700">
                {[
                  [Clock, 'Solo cobros reales: las comisiones nacen de pagos confirmados por Stripe. Pruebas, impagos y facturas anuladas no cuentan.'],
                  [Repeat, 'Devoluciones: un reembolso total o parcial ajusta la comisión de ese pago en la misma proporción.'],
                  [BarChart3, 'Cancelaciones: si el cliente cancela, deja de generar comisiones; si vuelve a pagar dentro de sus 12 meses, se reanudan.'],
                  [ShieldCheck, 'Antifraude: prohibidos los autorreferidos, cuentas falsas, spam y pujar por la marca Reserva360 en buscadores.'],
                ].map(([I, t]) => <li key={t} className="flex gap-3"><I className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" aria-hidden="true" />{t}</li>)}
              </ul>
              <p className="mt-4 text-xs text-slate-500">Tratamos tus datos según nuestra <Link href="/privacidad" className="underline">política de privacidad</Link> para gestionar el programa y tus pagos (base legal: ejecución del contrato y obligaciones fiscales).</p>
            </div>
          </div>
        </section>

        <section className="container mx-auto max-w-3xl px-4 py-16 md:px-6" aria-labelledby="faq">
          <h2 id="faq" className="text-3xl font-bold tracking-tight">Preguntas frecuentes</h2>
          <div className="mt-8"><Faq faqs={FAQS} /></div>
          <div className="mt-10 text-center"><a href="#acceso" className="inline-flex rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700">Solicitar acceso de partner</a></div>
        </section>
      </main>
      <MarketingFooter />
    </>
  );
}
