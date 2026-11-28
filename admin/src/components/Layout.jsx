import { useEffect, useRef, useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { admin } from '../api.js';
import { Avatar } from './ui.jsx';
import { SITE_ORIGIN } from '../pages/PageBuilder.jsx';
import { ChatStatus, useChat } from '../chat.jsx';

export const NAV = [
  { group: 'General', items: [
    { to: '/', label: 'Dashboard', icon: 'bi-speedometer2', perm: 'dashboard.view', end: true },
    { to: '/chat', label: 'Live chat', icon: 'bi-chat-dots', perm: 'chat.view', badge: 'chat' },
    { to: '/appointments', label: 'Appointments', icon: 'bi-calendar2-heart', perm: 'appointments.view', badge: 'appointments' }
  ] },
  { group: 'Website', items: [
    { to: '/pages', label: 'Pages & sections', icon: 'bi-grid-1x2', perm: 'pages.view' },
    { to: '/menus', label: 'Menus', icon: 'bi-menu-button-wide', perm: 'menus.view' },
    { to: '/media', label: 'Media library', icon: 'bi-images', perm: 'media.view' }
  ] },
  { group: 'Hospital', items: [
    { to: '/doctors', label: 'Doctors', icon: 'bi-person-badge', perm: 'doctors.view' },
    { to: '/departments', label: 'Departments', icon: 'bi-diagram-3', perm: 'departments.view' },
    { to: '/services', label: 'Services', icon: 'bi-clipboard2-pulse', perm: 'services.view' },
    { to: '/testimonials', label: 'Testimonials', icon: 'bi-chat-quote', perm: 'testimonials.view' },
    { to: '/faqs', label: 'FAQs', icon: 'bi-question-circle', perm: 'faqs.view' },
    { to: '/gallery', label: 'Gallery', icon: 'bi-camera', perm: 'gallery.view' },
    { to: '/directory', label: 'Phone directory', icon: 'bi-telephone', perm: 'directory.view' }
  ] },
  { group: 'Blog', items: [
    { to: '/blog', label: 'Articles', icon: 'bi-journal-richtext', perm: 'blog.view' },
    { to: '/blog-categories', label: 'Categories', icon: 'bi-tags', perm: 'blog.view' },
    { to: '/comments', label: 'Comments', icon: 'bi-chat-left-dots', perm: 'comments.view', badge: 'comments' }
  ] },
  { group: 'Administration', items: [
    { to: '/users', label: 'Users', icon: 'bi-people', perm: 'users.view' },
    { to: '/roles', label: 'Roles & permissions', icon: 'bi-shield-lock', perm: 'roles.view' },
    { to: '/settings', label: 'Site settings', icon: 'bi-sliders', perm: 'settings.view' },
    { to: '/activity', label: 'Activity log', icon: 'bi-clock-history', perm: 'activity.view' }
  ] }
];

function useBadges(can, pathname) {
  const [b, setB] = useState({});
  useEffect(() => {
    const out = {};
    const jobs = [];
    if (can('appointments.view')) jobs.push(admin.get('/appointments?limit=1').then((r) => { out.appointments = r.counts?.new || 0; }));
    if (can('comments.view')) jobs.push(admin.get('/comments?status=pending').then((r) => { out.comments = r.counts?.pending || 0; }));
    Promise.allSettled(jobs).then(() => setB(out));
  }, [can, pathname]);
  return b;
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  return (
    <div className="position-relative" ref={ref}>
      <button type="button" className="btn btn-ghost d-flex align-items-center gap-2 px-2" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Avatar name={user.name} src={user.avatar} small />
        <span className="text-start d-none d-sm-block lh-sm"><span className="d-block fw-semibold text-dark small">{user.name}</span>
          <span className="d-block small" style={{ color: user.role_color }}>{user.role_name}</span></span>
        <i className="bi bi-chevron-down small" />
      </button>
      {open && (
        <div className="dropdown-menu show end-0 mt-1" style={{ minWidth: 220 }}>
          <div className="px-2 py-1 small text-muted text-truncate">{user.email}</div>
          <hr className="my-1" />
          <Link className="dropdown-item" to="/profile" onClick={() => setOpen(false)}><i className="bi bi-person-circle" />My profile</Link>
          <a className="dropdown-item" href={SITE_ORIGIN || '/'} target="_blank" rel="noreferrer"><i className="bi bi-globe2" />Open website</a>
          <hr className="my-1" />
          <button type="button" className="dropdown-item text-danger" onClick={logout}><i className="bi bi-box-arrow-right" />Sign out</button>
        </div>
      )}
    </div>
  );
}

export default function Layout({ children }) {
  const { can } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const chat = useChat();
  const badges = { ...useBadges(can, pathname), chat: chat?.unread || 0 };
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 4);
    window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);

  return (
    <div className="app">
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Main navigation">
        <Link to="/" className="brand">
          <span className="logo"><img src="/assets/images/favicon.png" alt="" /></span>
          <span><strong>Lifeline</strong><small>Hospital admin</small></span>
        </Link>
        <nav>
          {NAV.map((g) => {
            const items = g.items.filter((i) => can(i.perm));
            if (!items.length) return null;
            return (
              <div key={g.group}>
                <div className="group">{g.group}</div>
                {items.map((i) => (
                  <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                    <i className={`bi ${i.icon}`} />{i.label}
                    {i.badge && badges[i.badge] > 0 && <span className="count">{badges[i.badge]}</span>}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="foot"><i className="bi bi-heart-pulse me-1" />Lifeline Superspeciality Hospital</div>
      </aside>
      <div className={`sidebar-backdrop ${open ? 'show' : ''}`} onClick={() => setOpen(false)} />
      <div className="main">
        <header className={`topbar ${scrolled ? 'scrolled' : ''}`}>
          <button type="button" className="btn btn-ghost btn-icon d-lg-none" onClick={() => setOpen(true)} aria-label="Open menu"><i className="bi bi-list fs-4" /></button>
          <div className="flex-grow-1" />
          <ChatStatus />
          <a href={SITE_ORIGIN || '/'} target="_blank" rel="noreferrer" className="btn btn-light btn-sm d-none d-md-inline-flex"><i className="bi bi-box-arrow-up-right" />View website</a>
          <UserMenu />
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
