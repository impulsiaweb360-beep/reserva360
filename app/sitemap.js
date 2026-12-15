import { SITE_URL } from '@/lib/site';
import { SECTORS } from '@/lib/marketing/sectors';
import { POSTS, BLOG_CATEGORIES } from '@/lib/marketing/blog';

// sitemap.xml dinámico: solo páginas públicas indexables.
// lastmod: fecha de la última modificación SIGNIFICATIVA de cada página (no la del despliegue).
// Actualiza estas fechas solo cuando cambie de verdad el contenido de la página.
const PAGE_UPDATED = {
  home: '2026-12-06',
  sectors: '2026-12-06',
  whatsapp: '2026-12-06',
  contacto: '2026-11-22',
  demo: '2026-11-22',
  privacidad: '2026-11-23',
  cookies: '2026-11-18',
};

const postDate = (p) => p.updated || p.date;
const latestOf = (posts) => posts.reduce((m, p) => (postDate(p) > m ? postDate(p) : m), '2026-01-01');

export default function sitemap() {
  return [
    { url: `${SITE_URL}/`, lastModified: PAGE_UPDATED.home, changeFrequency: 'weekly', priority: 1 },
    ...SECTORS.map((s) => ({ url: `${SITE_URL}/${s.slug}`, lastModified: PAGE_UPDATED.sectors, changeFrequency: 'monthly', priority: 0.9 })),
    { url: `${SITE_URL}/blog`, lastModified: latestOf(POSTS), changeFrequency: 'weekly', priority: 0.7 },
    ...BLOG_CATEGORIES.map((c) => ({
      url: `${SITE_URL}/blog/categoria/${c.slug}`,
      lastModified: latestOf(POSTS.filter((p) => p.category === c.slug)),
      changeFrequency: 'weekly',
      priority: 0.5,
    })),
    ...POSTS.map((p) => ({ url: `${SITE_URL}/blog/${p.slug}`, lastModified: postDate(p), changeFrequency: 'monthly', priority: 0.6 })),
    { url: `${SITE_URL}/asistente-virtual-reservas-whatsapp`, lastModified: PAGE_UPDATED.whatsapp, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE_URL}/partners`, lastModified: '2026-12-15', changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/contacto`, lastModified: PAGE_UPDATED.contacto, changeFrequency: 'yearly', priority: 0.6 },
    { url: `${SITE_URL}/demo`, lastModified: PAGE_UPDATED.demo, changeFrequency: 'yearly', priority: 0.7 },
    { url: `${SITE_URL}/privacidad`, lastModified: PAGE_UPDATED.privacidad, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${SITE_URL}/cookies`, lastModified: PAGE_UPDATED.cookies, changeFrequency: 'yearly', priority: 0.2 },
  ];
}
