// Uso único: sincroniza los precios de Stripe (modo del entorno actual) con lib/plans.js
import { ensurePrices } from '../lib/billing-server.js';
import Stripe from 'stripe';
const out = await ensurePrices();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
for (const [k, id] of Object.entries(out)) {
  const p = await stripe.prices.retrieve(id);
  console.log(k, p.lookup_key, p.unit_amount, p.recurring?.interval, p.active);
}
