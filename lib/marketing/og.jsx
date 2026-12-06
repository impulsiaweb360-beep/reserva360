// Imagen social (Open Graph) propia de Reserva360, generada con el título real de cada página.
// Es un diseño gráfico (no una captura): no muestra interfaces ni funciones.
import { ImageResponse } from 'next/og';

export const OG_SIZE = { width: 1200, height: 630 };

export function renderOg({ kicker = 'Reserva360', title, subtitle }) {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: 'linear-gradient(135deg, #312e81 0%, #4f46e5 55%, #7c3aed 100%)', color: 'white', fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 56, height: 56, borderRadius: 14, background: 'white', color: '#4f46e5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, fontWeight: 800 }}>R</div>
          <div style={{ fontSize: 30, fontWeight: 700, display: 'flex' }}>Reserva<span style={{ color: '#6ee7b7' }}>360</span></div>
          <div style={{ marginLeft: 16, fontSize: 22, padding: '6px 16px', borderRadius: 999, background: 'rgba(255,255,255,0.15)', display: 'flex' }}>{kicker}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ fontSize: title.length > 60 ? 56 : 66, fontWeight: 800, lineHeight: 1.1, display: 'flex' }}>{title}</div>
          {subtitle ? <div style={{ fontSize: 28, color: '#e0e7ff', lineHeight: 1.35, display: 'flex' }}>{subtitle}</div> : null}
        </div>
        <div style={{ fontSize: 24, color: '#c7d2fe', display: 'flex' }}>reserva360.es · Gestión de citas y reservas online</div>
      </div>
    ),
    OG_SIZE,
  );
}
