'use client';

// Seguimiento de enlaces de partner (?ref=CODIGO). El clic se registra en el servidor; la cookie persistente
// solo se crea si el visitante ha aceptado las cookies. Sin consentimiento, la atribución se conserva en memoria
// durante la visita y viaja en el formulario de registro (queda guardada en los datos de la cuenta).
import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

export function getPartnerRef() {
  if (typeof window === 'undefined') return '';
  return window.__r360ref || '';
}

export default function PartnerRefTracker() {
  const pathname = usePathname();
  const sp = useSearchParams();
  const code = sp?.get('ref');
  useEffect(() => {
    if (!code || !/^[A-Za-z0-9]{4,16}$/.test(code)) return;
    if (window.__r360refCode === code.toUpperCase()) return;
    let consent = false;
    try { consent = localStorage.getItem('r360_cookie_consent') === 'granted'; } catch { /* */ }
    fetch('/api/partners/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, path: pathname, consent }) })
      .then((r) => r.json())
      .then((d) => { if (d?.attribution_id) { window.__r360ref = d.attribution_id; window.__r360refCode = code.toUpperCase(); } })
      .catch(() => {});
  }, [code, pathname]);
  return null;
}

// Campo oculto para el formulario de registro de negocios
export function PartnerRefField() {
  useEffect(() => {
    const el = document.getElementById('r360_ref_field');
    if (el) el.value = getPartnerRef();
  }, []);
  return <input type="hidden" id="r360_ref_field" name="r360_ref" defaultValue="" />;
}
