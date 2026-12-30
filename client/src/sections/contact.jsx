import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Section } from '../components/common.jsx';
import { useSite, telHref, waUrl } from '../site.jsx';
import { api } from '../api.js';
import { t, dateLocale } from '../i18n.js';

export function ContactCards({ s }) {
  const site = useSite();
  const c = site.settings.contact || {};
  return (
    <Section s={s} className="section pb-0">
      <div className="row g-4">
        <div className="col-sm-6 col-lg-3"><div className="contact-card"><div className="ci"><i className="bi bi-geo-alt" /></div><h3 className="h6">{t('Address')}</h3><p className="text-muted-ll mb-0">{c.address}</p></div></div>
        <div className="col-sm-6 col-lg-3"><div className="contact-card"><div className="ci"><i className="bi bi-telephone" /></div><h3 className="h6">{t('Reception')}</h3>
          <a href={telHref(c.phone)}>{c.phone}</a>
          {c.emergency && <div className="small text-muted-ll mt-1">{t('Emergency')}: <a href={telHref(c.emergency)}>{c.emergency}</a></div>}</div></div>
        <div className="col-sm-6 col-lg-3"><div className="contact-card"><div className="ci" style={{ background: '#e6f9ee', color: 'var(--ll-wa-dark)' }}><i className="bi bi-whatsapp" /></div><h3 className="h6">WhatsApp</h3>
          <a href={waUrl(site, 'Hello Lifeline Hospital')} target="_blank" rel="noopener">+{c.whatsapp?.replace(/^91/, '91 ')}</a><div className="small text-muted-ll mt-1">{t('Appointments & enquiries')}</div></div></div>
        <div className="col-sm-6 col-lg-3"><div className="contact-card"><div className="ci"><i className="bi bi-envelope" /></div><h3 className="h6">{t('Email')}</h3>
          <a href={`mailto:${c.email}`} className="text-break">{c.email}</a><div className="small text-muted-ll mt-1">{c.hours}</div></div></div>
      </div>
    </Section>
  );
}

export function AppointmentForm({ s, data }) {
  const site = useSite();
  const location = useLocation();
  const formRef = useRef(null);
  const [validated, setValidated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [error, setError] = useState('');
  const [f, setF] = useState({ name: '', phone: '', department: '', date: '', time: '', message: '' });
  const set = (k) => (e) => setF((v) => ({ ...v, [k]: e.target.value }));
  const saveToDb = site.settings.booking?.save_to_db !== false;

  useEffect(() => {
    const dept = new URLSearchParams(location.search).get('dept');
    if (dept && data?.departments?.includes(dept)) setF((v) => ({ ...v, department: dept }));
    if (location.hash === `#${s.anchor}`) setTimeout(() => document.getElementById(s.anchor)?.scrollIntoView({ behavior: 'smooth' }), 150);
  }, [location.search, location.hash, data, s.anchor]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!formRef.current.checkValidity()) { setValidated(true); return; }
    const lines = [site.settings.booking?.greeting || t('Hello Lifeline Hospital, I would like to book an appointment.'), '', `*${t('Name')}:* ${f.name}`, `*${t('Phone')}:* ${f.phone}`];
    if (f.department) lines.push(`*${t('Department')}:* ${t(f.department)}`);
    if (f.date) lines.push(`*${t('Preferred date')}:* ${new Date(`${f.date}T00:00`).toLocaleDateString(dateLocale, { day: 'numeric', month: 'short', year: 'numeric' })}`);
    if (f.time) lines.push(`*${t('Preferred time')}:* ${t(f.time)}`);
    if (f.message) lines.push(`*${t('Message')}:* ${f.message}`);
    // Open the WhatsApp window synchronously so pop-up blockers allow it.
    const viaWhatsApp = s.open_whatsapp !== false;
    if (viaWhatsApp) window.open(waUrl(site, lines.join('\n')), '_blank', 'noopener');
    if (saveToDb) {
      setBusy(true);
      try {
        await api('/appointments', { method: 'POST', body: f });
      } catch (err) {
        // If WhatsApp opened, the request still reaches the hospital; only surface the error otherwise.
        if (!viaWhatsApp) { setError(err.message); setBusy(false); return; }
      }
      setBusy(false);
    }
    setDone(f.name);
    setF({ name: '', phone: '', department: '', date: '', time: '', message: '' });
    setValidated(false);
  }

  return (
    <Section s={s}>
      <div className="row g-5">
        <div className={data?.directory?.length ? 'col-lg-7' : 'col-lg-8 mx-auto'}>
          <div className="form-card">
            {s.eyebrow && <span className="eyebrow">{s.eyebrow}</span>}
            <h2 className="h3 mb-2">{s.title}</h2>
            {s.text && <p className="text-muted-ll mb-4">{s.text}</p>}
            {done && (
              <div className="alert alert-success d-flex gap-2 align-items-start" role="status">
                <i className="bi bi-check-circle-fill fs-5" />
                <div><strong>{t('Thank you, {name}!', { name: done })}</strong> {t('Your request has been received. Our team will call you to confirm the slot.')}
                  <button type="button" className="btn btn-link btn-sm p-0 ms-1 align-baseline" onClick={() => setDone(null)}>{t('Book another')}</button></div>
              </div>
            )}
            {error && <div className="alert alert-danger">{t(error)}</div>}
            <form ref={formRef} noValidate className={validated ? 'was-validated' : ''} onSubmit={submit}>
              <div className="row g-3">
                <div className="col-md-6"><label className="form-label" htmlFor="fName">{t('Patient name')} *</label>
                  <input className="form-control" id="fName" required autoComplete="name" value={f.name} onChange={set('name')} maxLength={120} />
                  <div className="invalid-feedback">{t("Please enter the patient's name")}</div></div>
                <div className="col-md-6"><label className="form-label" htmlFor="fPhone">{t('Phone number')} *</label>
                  <input className="form-control" id="fPhone" type="tel" required pattern="[0-9+\s\-]{10,15}" autoComplete="tel" value={f.phone} onChange={set('phone')} />
                  <div className="invalid-feedback">{t('Please enter a valid phone number')}</div></div>
                <div className="col-md-6"><label className="form-label" htmlFor="fDept">{t('Department')}</label>
                  <select className="form-select" id="fDept" value={f.department} onChange={set('department')}>
                    <option value="">{t('Not sure / General enquiry')}</option>
                    {(data?.departments || []).map((d) => <option key={d} value={d}>{t(d)}</option>)}
                  </select></div>
                <div className="col-md-3 col-6"><label className="form-label" htmlFor="fDate">{t('Preferred date')}</label>
                  <input className="form-control" id="fDate" type="date" min={new Date().toLocaleDateString('en-CA')} value={f.date} onChange={set('date')} /></div>
                <div className="col-md-3 col-6"><label className="form-label" htmlFor="fTime">{t('Time')}</label>
                  <select className="form-select" id="fTime" value={f.time} onChange={set('time')}>
                    <option value="">{t('Any time')}</option>{['Morning', 'Afternoon', 'Evening'].map((x) => <option key={x} value={x}>{t(x)}</option>)}
                  </select></div>
                <div className="col-12"><label className="form-label" htmlFor="fMsg">{t('Symptoms / message')}</label>
                  <textarea className="form-control" id="fMsg" rows={3} placeholder={t('Briefly describe the problem (optional)')} value={f.message} onChange={set('message')} maxLength={2000} /></div>
                <div className="col-12"><button className="btn btn-wa btn-lg w-100" type="submit" disabled={busy}>
                  <i className={`bi ${busy ? 'bi-hourglass-split' : 'bi-whatsapp'}`} />{s.button_label || t('Send on WhatsApp')}
                </button></div>
              </div>
            </form>
          </div>
        </div>
        {data?.directory?.length > 0 && (
          <div className="col-lg-5">
            <h2 className="h4 mb-3">{s.directory_title || t('Department contacts')}</h2>
            <ul className="list-group directory">
              {data.directory.map((d) => (
                <li key={d.name} className="list-group-item"><span><i className={`bi ${d.icon} text-primary-ll me-2`} />{d.name}</span><a href={telHref(d.phone)}>{d.phone}</a></li>
              ))}
            </ul>
            {s.hours_text && <div className="contact-card mt-4"><h3 className="h6 mb-1"><i className="bi bi-clock me-1 text-primary-ll" />{s.hours_title}</h3><p className="text-muted-ll mb-0">{s.hours_text}</p></div>}
          </div>
        )}
      </div>
    </Section>
  );
}
