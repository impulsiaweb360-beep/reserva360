// Conciliación diaria de Reserva360 Partners: aprueba comisiones tras la retención y repasa los pagos reales
// y devoluciones en Stripe para registrar lo que un webhook no hubiera podido procesar (idempotente).
import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getStripe, isStripeConfigured } from '@/lib/stripe';
import { reconcile } from '@/lib/partners/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function run(request) {
  const auth = request.headers.get('authorization') || '';
  const ok = [process.env.CRON_SECRET, process.env.WEBHOOK_CRON_SECRET].filter(Boolean).some((sec) => auth === `Bearer ${sec}`);
  if (!ok) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const r = await reconcile(createSupabaseAdminClient(), isStripeConfigured() ? getStripe() : null);
  console.log(JSON.stringify({ tag: 'partners_reconcile', ...r }));
  return NextResponse.json(r);
}
export const GET = run;
export const POST = run;
