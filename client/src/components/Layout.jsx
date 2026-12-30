import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useSite, telHref, waUrl, waNumber } from '../site.jsx';
import { track } from '../api.js';
import { t, lang, setLang, dictionary } from '../i18n.js';

function MenuLink({ item, className, ...rest }) {
  if (/^(https?:|tel:|mailto:)/.test(item.url)) {
    return <a href={item.url} className={className} {...(item.open_new_tab ? { target: '_blank', rel: 'noopener' } : {})} {...rest}>{item.label}</a>;
  }
  return <NavLink to={item.url} end={item.url === '/'} className={className} {...rest}>{item.label}</NavLink>;
}

/** English / Hindi switch. The label is always written in the language it switches to. */
function LanguageSwitch() {
  const next = lang === 'hi' ? 'en' : 'hi';
  return (
    <button type="button" className="lang-switch" lang={next} onClick={() => setLang(next)}
      aria-label={next === 'hi' ? 'वेबसाइट हिन्दी में देखें' : 'View website in English'}>
      <i className="bi bi-translate" aria-hidden="true" />{next === 'hi' ? 'हिन्दी' : 'English'}
    </button>
  );
}

function Header() {
  const site = useSite();
  const { contact: c = {}, topbar = {}, site: info = {}, booking = {} } = site.settings;
  const location = useLocation();
  const navRef = useRef(null);
  useEffect(() => {
    const el = navRef.current;
    if (el?.classList.contains('show') && window.bootstrap) window.bootstrap.Collapse.getOrCreateInstance(el).hide();
  }, [location.pathname]);
  return (
    <>
      {topbar.show !== false && (
        <div className="topbar d-none d-md-block"><div className="container d-flex justify-content-between align-items-center">
          <div className="d-flex gap-4 py-2">
            {c.short_address && <span><i className="bi bi-geo-alt me-1" />{c.short_address}</span>}
            {c.email && <a href={`mailto:${c.email}`}><i className="bi bi-envelope me-1" />{c.email}</a>}
            {topbar.hours_text && <span><i className="bi bi-clock me-1" />{topbar.hours_text}</span>}
          </div>
          {c.emergency && <a className="emergency" href={telHref(c.emergency)}><i className="bi bi-telephone-fill me-1" />{t('Emergency')}: {c.emergency}</a>}
        </div></div>
      )}
      <nav className="navbar navbar-expand-xl navbar-ll sticky-top"><div className="container">
        <Link className="navbar-brand" to="/"><img src={info.logo} alt={info.name} width="205" height="52" /></Link>
        <LanguageSwitch />
        <button className="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav" aria-controls="mainNav" aria-expanded="false" aria-label="Toggle navigation">
          <span className="navbar-toggler-icon" />
        </button>
        <div className="collapse navbar-collapse" id="mainNav" ref={navRef}>
          <ul className="navbar-nav ms-auto mb-3 mb-xl-0">
            {(site.menus.header || []).map((m) => <li key={m.url + m.label} className="nav-item"><MenuLink item={m} className="nav-link" /></li>)}
          </ul>
          <a className="btn btn-wa ms-xl-3 text-nowrap" href={waUrl(site, booking.greeting || 'Hello Lifeline Hospital, I would like to book an appointment.')} target="_blank" rel="noopener">
            <i className="bi bi-whatsapp" />{info.nav_button_label || t('Book Appointment')}
          </a>
        </div>
      </div></nav>
    </>
  );
}

function Footer() {
  const site = useSite();
  const { contact: c = {}, social = {}, site: info = {} } = site.settings;
  const socials = [['facebook', 'Facebook'], ['instagram', 'Instagram'], ['youtube', 'YouTube'], ['twitter', 'X'], ['linkedin', 'LinkedIn']].filter(([k]) => social[k]);
  return (
    <footer className="footer pt-5">
      <div className="container pb-4"><div className="row g-4">
        <div className="col-lg-4">
          <Link to="/" className="footer-logo mb-3"><img src={info.logo} alt={info.short_name || info.name} /></Link>
          <p>{info.footer_about}</p>
          <div className="social">
            {socials.map(([k, label]) => <a key={k} href={social[k]} target="_blank" rel="noopener" aria-label={label}><i className={`bi bi-${k === 'twitter' ? 'twitter-x' : k}`} /></a>)}
            <a href={waUrl(site, 'Hello Lifeline Hospital')} target="_blank" rel="noopener" aria-label="WhatsApp"><i className="bi bi-whatsapp" /></a>
          </div>
        </div>
        <div className="col-6 col-lg-2"><h5>{t('Quick Links')}</h5><ul>{(site.menus.footer_links || []).map((m) => <li key={m.url + m.label}><MenuLink item={m} /></li>)}</ul></div>
        <div className="col-6 col-lg-3"><h5>{t('Services')}</h5><ul>{(site.menus.footer_services || []).map((m) => <li key={m.url + m.label}><MenuLink item={m} /></li>)}</ul></div>
        <div className="col-lg-3"><h5>{t('Contact')}</h5><ul>
          {c.address && <li className="d-flex gap-2"><i className="bi bi-geo-alt" /><span>{c.address}</span></li>}
          {c.phone && <li className="d-flex gap-2"><i className="bi bi-telephone" /><a href={telHref(c.phone)}>{c.phone}</a></li>}
          {c.emergency && <li className="d-flex gap-2"><i className="bi bi-heart-pulse" /><a href={telHref(c.emergency)}>{t('Emergency')}: {c.emergency}</a></li>}
          {c.email && <li className="d-flex gap-2"><i className="bi bi-envelope" /><a href={`mailto:${c.email}`} className="text-break">{c.email}</a></li>}
          {c.hours && <li className="d-flex gap-2"><i className="bi bi-clock" /><span>{c.hours}</span></li>}
        </ul></div>
      </div></div>
      <div className="footer-bottom py-3"><div className="container d-flex flex-column flex-md-row justify-content-between gap-2">
        <span>&copy; {new Date().getFullYear()} {info.copyright}</span>
        {info.credit && <span>{info.credit}</span>}
      </div></div>
    </footer>
  );
}

function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 500);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return <button className={`back-top ${show ? 'show' : ''}`} type="button" aria-label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><i className="bi bi-arrow-up" /></button>;
}

/** Feeds the existing chat assistant script with live data, then loads it once. */
function useChatbot(site) {
  useEffect(() => {
    if (site.settings.booking?.chatbot_enabled === false || window.__llChatLoaded) return;
    const c = site.settings.contact || {};
    window.LL = {
      lang, dict: dictionary(),
      wa: waNumber(site), phone: c.phone, emergency: c.emergency, ambulance: c.ambulance, email: c.email, address: c.address,
      departments: site.departments.map((d) => ({ name: d.name, en: d.name_en, desc: d.description })),
      services: site.services.map((s) => ({ name: s.name, en: s.name_en, desc: s.short_desc, url: `/services/${s.slug}` })),
      doctors: site.doctors.map((d) => ({ name: d.name, en: d.name_en, spec: d.specialization, specEn: d.specialization_en, qual: d.qualification })),
      directory: site.directory.map((d) => ({ name: d.name, phone: d.phone })),
      faqs: site.faqs.map((f) => ({ q: f.question, a: f.answer }))
    };
    // Live chat with reception (and chat appointment requests) goes through /api/public/chat, see chatbot.js.
    window.__llChatLoaded = true;
    const s = document.createElement('script');
    s.src = `/chatbot.js?v=${__BUILD__}`; // eslint-disable-line no-undef
    s.defer = true;
    document.body.appendChild(s);
  }, [site]);
}

export default function Layout({ children }) {
  const site = useSite();
  const location = useLocation();
  const c = site.settings.contact || {};
  useChatbot(site);
  useEffect(() => {
    if (!location.hash) window.scrollTo(0, 0);
    track(location.pathname);
  }, [location.pathname, location.hash]);
  return (
    <>
      <Header />
      <main>{children}</main>
      <Footer />
      {site.settings.booking?.floating_buttons !== false && <>
        <a className="float-call" href={telHref(c.emergency)} aria-label="Call emergency"><i className="bi bi-telephone-fill" /></a>
        <a className="float-wa" href={waUrl(site, 'Hello Lifeline Hospital, I need some help.')} target="_blank" rel="noopener" aria-label="Chat on WhatsApp"><i className="bi bi-whatsapp" /></a>
      </>}
      <BackToTop />
    </>
  );
}
