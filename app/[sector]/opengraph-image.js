import { renderOg, OG_SIZE } from '@/lib/marketing/og';
import { getSector } from '@/lib/marketing/sectors';

export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = 'Reserva360: software de reservas por sector';

export default function Image({ params }) {
  const s = getSector(params.sector);
  return renderOg({ kicker: s?.name || 'Sectores', title: s?.h1 || 'Reserva360', subtitle: 'Reservas online 24 h, agenda por profesional y citas por WhatsApp.' });
}
