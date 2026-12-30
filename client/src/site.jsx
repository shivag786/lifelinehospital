import { createContext, useContext } from 'react';
import { t, dateLocale } from './i18n.js';

export const SiteContext = createContext(null);
export const useSite = () => useContext(SiteContext);

/** WhatsApp number from settings, with the original site's number as a fallback. */
export function waNumber(site) {
  return (site?.settings?.contact?.whatsapp || '917309055947').replace(/\D/g, '');
}

export function waUrl(site, text) {
  return `https://wa.me/${waNumber(site)}?text=${encodeURIComponent(t(text))}`;
}

export const telHref = (n) => `tel:${String(n || '').replace(/[^\d+]/g, '')}`;

/**
 * Resolves the button URL convention used in section settings:
 *   "whatsapp:<message>" -> wa.me link with that message
 *   "tel:<number>"       -> phone link
 *   "/path" or "https://..." -> normal link
 */
export function resolveLink(site, url) {
  if (!url) return { href: '#', external: false, kind: 'link' };
  if (url.startsWith('whatsapp:')) return { href: waUrl(site, url.slice(9)), external: true, kind: 'wa' };
  if (url.startsWith('tel:')) return { href: telHref(url.slice(4)), external: false, kind: 'tel' };
  if (/^(https?:|mailto:)/.test(url)) return { href: url, external: url.startsWith('http'), kind: 'external' };
  return { href: url, external: false, kind: 'internal' };
}

export function pageTitle(site, title) {
  const seo = site?.settings?.seo || {};
  if (!title) return seo.default_title || 'Lifeline Hospital';
  return title.includes('|') || title.includes('Lifeline') ? title : `${title}${seo.title_suffix || ''}`;
}

export const formatDate = (d) => (d ? new Date(String(d).replace(' ', 'T')).toLocaleDateString(dateLocale, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
