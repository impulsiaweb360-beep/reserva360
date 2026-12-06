import { renderOg, OG_SIZE } from '@/lib/marketing/og';

export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = 'Asistente de citas por WhatsApp de Reserva360';

export default function Image() {
  return renderOg({ kicker: 'WhatsApp', title: 'Asistente virtual de reservas por WhatsApp', subtitle: 'Tus clientes reservan, cambian o cancelan citas con botones, 24/7.' });
}
