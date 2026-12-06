import { renderOg, OG_SIZE } from '@/lib/marketing/og';
import { getPost, getCategory } from '@/lib/marketing/blog';

export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = 'Artículo del blog de Reserva360';

export default function Image({ params }) {
  const p = getPost(params.slug);
  return renderOg({ kicker: getCategory(p?.category)?.name || 'Blog', title: p?.title || 'Blog de Reserva360' });
}
