# Cambio de tarifas (aprobado por el usuario): fundador 20 %, Business 29,99 €/mes o 330 €/año, profesionales ilimitados en Business.
import re

def rep(p, a, b, cnt=1, must=True):
    s = open(p, encoding='utf-8').read()
    if a not in s:
        if must: raise SystemExit(f'NO ENCONTRADO en {p}: {a[:80]}')
        return
    s = s.replace(a, b) if cnt == 0 else s.replace(a, b, cnt)
    open(p, 'w', encoding='utf-8').write(s)

# ---------- Planes (fuente única) ----------
P = '/app/lib/plans.js'
rep(P, "id: 'plan_business', key: 'business', name: 'Business', monthly: 39.99, yearly: 440,", "id: 'plan_business', key: 'business', name: 'Business', monthly: 29.99, yearly: 330,")
rep(P, "limits: { employees: 10, monthlyBookings: null,", "// employees: null = profesionales ilimitados\n    limits: { employees: null, monthlyBookings: null,")
rep(P, "'Todo lo del plan Pro', 'Hasta 10 profesionales',", "'Todo lo del plan Pro', 'Profesionales ilimitados',")
rep(P, "// Programa de fundadores: 30 % durante 3 ciclos pagados, solo en pago mensual (en anual: precio anual normal, que ya incluye un mes gratis)\nexport const FOUNDER_DISCOUNT = 30;",
       "// Programa de fundadores: 20 % durante 3 ciclos pagados en pago mensual; en anual, precio anual normal y 13 meses cubiertos (1 gratis)\nexport const FOUNDER_DISCOUNT = 20;")

# ---------- Stripe: importes y migración automática de precios ----------
B = '/app/lib/billing-server.js'
rep(B, "{ key: 'business_month', plan: 'business', interval: 'month', amount: 3999 },", "{ key: 'business_month', plan: 'business', interval: 'month', amount: 2999 },")
rep(B, "{ key: 'business_year', plan: 'business', interval: 'year', amount: 44000 },", "{ key: 'business_year', plan: 'business', interval: 'year', amount: 33000 },")
rep(B, """    const existing = await stripe.prices.list({ lookup_keys: [lookup], active: true, limit: 1 });
    if (existing.data[0]) { out[d.key] = existing.data[0].id; continue; }
    if (!products[d.plan]) {""", """    const existing = await stripe.prices.list({ lookup_keys: [lookup], active: true, limit: 1 });
    const old = existing.data[0];
    if (old && old.unit_amount === d.amount && old.recurring?.interval === d.interval) { out[d.key] = old.id; continue; }
    if (!products[d.plan]) {""")
rep(B, """      lookup_key: lookup,
      metadata: { r360_plan: d.plan, r360_interval: d.interval },
    });
    out[d.key] = price.id;""", """      lookup_key: lookup,
      // Si el importe cambió, el nuevo precio se queda con la clave y el anterior se archiva
      // (las suscripciones que ya existan con el precio anterior no se modifican)
      ...(old ? { transfer_lookup_key: true } : {}),
      metadata: { r360_plan: d.plan, r360_interval: d.interval },
    });
    if (old) await stripe.prices.update(old.id, { active: false }).catch(() => {});
    out[d.key] = price.id;""")

# ---------- Cupón fundador (los cupones de Stripe no se pueden editar: uno nuevo del 20 %) ----------
rep('/app/lib/founders.js', "export const FOUNDER_COUPON_ID = 'r360_fundador_30';", "export const FOUNDER_COUPON_ID = 'r360_fundador_20';")
rep('/app/app/api/billing/checkout/route.js', "//  · Mensual: 30 % de descuento en los 3 primeros pagos (cupón).", "//  · Mensual: 20 % de descuento en los 3 primeros pagos (cupón).")
rep('/app/app/api/billing/checkout/route.js', "// Mensual: cupón del 30 % (no se combina con otros códigos).", "// Mensual: cupón del 20 % (no se combina con otros códigos).")

# ---------- Uso del plan: "ilimitados" en vez de "null" ----------
rep('/app/components/app/BillingSettings.jsx', "<div className=\"font-semibold\">{s.usage.employees} / {lim.employees}</div>", "<div className=\"font-semibold\">{s.usage.employees} / {lim.employees ?? 'ilimitados'}</div>")

# ---------- Textos públicos ----------
rep('/app/lib/site.js', "un 30 % de descuento en tus 3 primeros meses", "un 20 % de descuento en tus 3 primeros meses")
rep('/app/lib/site.js', "discount: '30 %',", "discount: '20 %',")
rep('/app/components/app/FounderBenefitView.jsx', "30 % en pago mensual o 1 mes gratis", "20 % en pago mensual o 1 mes gratis", 0)
L = '/app/components/marketing/Landing.jsx'
rep(L, "Pro (19,99 €/mes) y Business (39,99 €/mes).", "Pro (19,99 €/mes) y Business (29,99 €/mes).")
rep(L, "admite hasta 3 profesionales y el Business hasta 10.", "admite hasta 3 profesionales y el Business, profesionales ilimitados.")
BL = '/app/lib/marketing/blog.js'
rep(BL, "Pro por 19,99 €/mes y Business por 39,99 €/mes,", "Pro por 19,99 €/mes y Business por 29,99 €/mes,")
rep(BL, "['Equipo de 2 a 10 profesionales con cita previa', ", "['Equipo de varios profesionales con cita previa', ")
rep(BL, "tienes un negocio con cita de 1 a 10 profesionales y quieres", "tienes un negocio con cita, con uno o con muchos profesionales, y quieres")
rep(BL, "control de stock o más de 10 profesionales.',", "o control de stock.',")
rep(BL, "la agenda para varios profesionales (hasta 3 en Pro y 10 en Business)", "la agenda para varios profesionales (hasta 3 en Pro e ilimitados en Business)")
rep(BL, "de servicios con cita (peluquería, barbería, estética, fisioterapia, consulta…) de una a diez personas.", "de servicios con cita (peluquería, barbería, estética, fisioterapia, consulta…), trabajes solo o en equipo.", must=False)
S = '/app/lib/marketing/sectors.js'
rep(S, "1 profesional en Free, hasta 3 en Pro y hasta 10 en Business.", "1 profesional en Free, hasta 3 en Pro e ilimitados en Business.")
rep(S, "'1 en el plan Free, hasta 3 en Pro y hasta 10 en Business.'", "'1 en el plan Free, hasta 3 en Pro e ilimitados en Business.'")
rep(S, "'Hasta 10 profesionales en el plan Business',", "'Profesionales ilimitados en el plan Business',")
rep(S, "'Hasta 3 en el plan Pro y hasta 10 en el plan Business.'", "'Hasta 3 en el plan Pro e ilimitados en el plan Business.'")
rep('/app/lib/marketing/sector-extras.js', " Admite hasta 10 profesionales en el plan Business.", " En el plan Business puedes añadir todos los profesionales que necesites.")

# ---------- Pruebas de fundadores ----------
T = '/app/scripts/test-fundadores.mjs'
s = open(T, encoding='utf-8').read()
s = s.replace('r360_fundador_30', 'r360_fundador_20').replace('percent_off: 30', 'percent_off: 20').replace("'Fundador -30%'", "'Fundador -20%'")
s = s.replace('cupón del 30 %', 'cupón del 20 %').replace('44000', '33000').replace('440 €', '330 €')
open(T, 'w', encoding='utf-8').write(s)
print('ok')
