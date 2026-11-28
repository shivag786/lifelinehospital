import { Section, SectionHead, SmartLink, Buttons, Icon, Counter, Breadcrumbs, useBootstrapCarousel } from '../components/common.jsx';

function Highlight({ text, word }) {
  if (!word || !text.includes(word)) return text;
  const i = text.indexOf(word);
  return <>{text.slice(0, i)}<span className="text-accent">{word}</span>{text.slice(i + word.length)}</>;
}

export function HeroCarousel({ s, section }) {
  const slides = s.slides || [];
  const id = `hero-${section.id}`;
  const ref = useBootstrapCarousel(s.interval, [slides.length]);
  if (!slides.length) return null;
  return (
    <section className="hero">
      <div id={id} ref={ref} className="carousel slide carousel-fade">
        <div className="carousel-inner">
          {slides.map((sl, i) => (
            <div key={i} className={`carousel-item ${i === 0 ? 'active' : ''}`}>
              <img src={sl.image} alt="" {...(i === 0 ? { fetchpriority: 'high' } : { loading: 'lazy' })} />
              <div className="hero-content"><div className="container"><div className="col-lg-7">
                {sl.badge && <span className="badge-soft d-inline-block mb-3"><i className="bi bi-heart-pulse me-1" />{sl.badge}</span>}
                {i === 0 ? <h1 className="mb-3"><Highlight text={sl.title || ''} word={sl.highlight} /></h1>
                  : <h2 className="mb-3 h1"><Highlight text={sl.title || ''} word={sl.highlight} /></h2>}
                {sl.subtitle && <p className="lead mb-4">{sl.subtitle}</p>}
                <Buttons s={sl} secondaryClass="btn btn-light" size="btn-lg" />
              </div></div></div>
            </div>
          ))}
        </div>
        {slides.length > 1 && <>
          <button className="carousel-control-prev" type="button" data-bs-target={`#${id}`} data-bs-slide="prev"><span className="carousel-control-prev-icon" aria-hidden="true" /><span className="visually-hidden">Previous</span></button>
          <button className="carousel-control-next" type="button" data-bs-target={`#${id}`} data-bs-slide="next"><span className="carousel-control-next-icon" aria-hidden="true" /><span className="visually-hidden">Next</span></button>
        </>}
      </div>
    </section>
  );
}

export function PageHeader({ s, page, crumbs }) {
  const title = s.title || page?.title;
  return (
    <section className="page-header" style={{ backgroundImage: s.image ? `url('${s.image}')` : undefined }}>
      <div className="container">
        <h1 className="mb-2">{title}</h1>
        {s.subtitle && <p className="lead mb-3" style={{ color: '#d8ece8', maxWidth: 640 }}>{s.subtitle}</p>}
        <Breadcrumbs items={crumbs || [{ label: 'Home', to: '/' }, { label: page?.title || title }]} />
      </div>
    </section>
  );
}

export function QuickActions({ s }) {
  return (
    <section className="quick-actions"><div className="container"><div className="row g-3">
      {(s.items || []).map((it, i) => (
        <div key={i} className="col-sm-6 col-lg-3">
          <div className={`quick-card ${it.variant || ''}`}>
            <div className="qi"><i className={`bi ${it.icon}`} /></div>
            <div>
              <h3>{it.title}</h3>
              <p>{it.text}</p>
              <SmartLink url={it.link_url} showIcon={false} className={`link ${it.variant === 'accent' ? 'text-accent' : ''}`}>{it.link_label} <i className="bi bi-arrow-right" /></SmartLink>
            </div>
          </div>
        </div>
      ))}
    </div></div></section>
  );
}

export function AboutIntro({ s }) {
  const media = s.image_small ? (
    <div className="about-collage">
      <img src={s.image} className="img-rounded" alt={s.title} style={{ aspectRatio: '4/3' }} loading="lazy" />
      <img src={s.image_small} className="img-rounded img-small" alt="" style={{ aspectRatio: '4/3' }} loading="lazy" />
      {s.badge_value && <div className="exp-badge"><strong>{s.badge_value}</strong>{s.badge_label}</div>}
    </div>
  ) : s.image ? <img src={s.image} className="img-rounded" style={{ aspectRatio: '5/3' }} alt={s.title} loading="lazy" /> : null;
  const text = (
    <div className={media ? 'col-lg-6' : 'col-lg-10 mx-auto'}>
      {s.eyebrow && <span className="eyebrow">{s.eyebrow}</span>}
      <h2 className="section-title">{s.title}</h2>
      <div className="text-muted-ll about-body" dangerouslySetInnerHTML={{ __html: s.body_html || '' }} />
      {s.checklist?.length > 0 && (
        <ul className={`check-list my-4 ${s.checklist.length > 4 ? 'row row-cols-sm-2 g-0' : ''}`}>{s.checklist.map((c, i) => <li key={i}>{c.text}</li>)}</ul>
      )}
      <Buttons s={s} primaryClass={s.primary_url?.startsWith('whatsapp:') ? 'btn btn-wa mt-2' : 'btn btn-primary'}
        secondaryClass={s.secondary_url?.startsWith('whatsapp:') ? 'btn btn-outline-wa' : s.secondary_url?.startsWith('tel:') ? 'btn btn-accent' : 'btn btn-outline-primary'} />
    </div>
  );
  return (
    <Section s={s}>
      <div className="row g-5 align-items-center">
        {s.image_side !== 'right' && media && <div className="col-lg-6">{media}</div>}
        {text}
        {s.image_side === 'right' && media && <div className="col-lg-6">{media}</div>}
      </div>
    </Section>
  );
}

export function Stats({ s }) {
  return (
    <section className="stats py-5"><div className="container"><div className="row g-4 text-center">
      {(s.items || []).map((it, i) => (
        <div key={i} className={`col-6 col-lg-${Math.max(2, Math.floor(12 / Math.max(s.items.length, 1)))}`}>
          <div className="stat-num"><Counter value={it.value} animate={it.animate} />{it.suffix}</div>
          <div className="stat-label">{it.label}</div>
        </div>
      ))}
    </div></div></section>
  );
}

function WhyItems({ items }) {
  return (items || []).map((it, i) => (
    <div key={i} className="why-item">
      {it.icon?.startsWith('bi-') ? <i className={`bi ${it.icon} why-bi`} /> : <img src={it.icon} alt="" loading="lazy" />}
      <div><h3>{it.title}</h3><p>{it.text}</p></div>
    </div>
  ));
}

export function WhyChoose({ s }) {
  const imgs = (s.images || []).filter((x) => x.image);
  const many = imgs.length >= 3;
  const text = (
    <div className={many ? 'col-lg-5' : 'col-lg-7'}>
      {s.eyebrow && <span className="eyebrow">{s.eyebrow}</span>}
      <h2 className="section-title">{s.title}</h2>
      {s.text && <p className="text-muted-ll mb-4">{s.text}</p>}
      <WhyItems items={s.items} />
    </div>
  );
  const media = many ? (
    <div className="col-lg-7"><div className="row g-3">
      <div className="col-7"><img src={imgs[0].image} className="img-rounded" style={{ aspectRatio: '4/5' }} alt="" loading="lazy" /></div>
      <div className="col-5 d-flex flex-column gap-3">
        <img src={imgs[1].image} className="img-rounded" style={{ aspectRatio: '1' }} alt="" loading="lazy" />
        <img src={imgs[2].image} className="img-rounded" style={{ aspectRatio: '1' }} alt="" loading="lazy" />
      </div>
    </div></div>
  ) : imgs[0] ? <div className="col-lg-5"><img src={imgs[0].image} className="img-rounded" style={{ aspectRatio: '4/5' }} alt="" loading="lazy" /></div> : null;
  return (
    <Section s={s}>
      <div className="row g-5 align-items-center">
        {s.image_side === 'left' && media}
        {text}
        {s.image_side !== 'left' && media}
      </div>
    </Section>
  );
}

export function Banner({ s, boxedTop }) {
  return (
    <section className={`section ${boxedTop}`}><div className="container">
      <div className="ayushman"><div className="row g-0 align-items-center">
        <div className={s.image ? 'col-lg-6 p-4 p-lg-5' : 'col-12 p-4 p-lg-5'}>
          {s.eyebrow && <span className="eyebrow">{s.eyebrow}</span>}
          <h2 className="section-title">{s.title}</h2>
          {s.text && <p className="text-muted-ll">{s.text}</p>}
          <Buttons s={s} />
        </div>
        {s.image && <div className="col-lg-6"><img src={s.image} alt={s.title} loading="lazy" /></div>}
      </div></div>
    </div></section>
  );
}

export function Accreditation({ s }) {
  return (
    <section className="py-5 border-top border-bottom"><div className="container">
      <div className="row align-items-center g-4">
        <div className="col-lg-5">{s.eyebrow && <span className="eyebrow">{s.eyebrow}</span>}<h2 className="h3 mb-0">{s.title}</h2></div>
        <div className="col-lg-7 d-flex flex-wrap align-items-center justify-content-lg-end gap-4 accred">
          {(s.items || []).map((it, i) => (it.image
            ? <img key={i} src={it.image} alt={it.label} loading="lazy" />
            : <div key={i} className="text-center"><div className="fs-1 text-primary-ll"><i className={`bi ${it.icon || 'bi-award'}`} /></div>
                <div className="small fw-semibold" style={{ whiteSpace: 'pre-line' }}>{it.label}</div></div>))}
        </div>
      </div>
    </div></section>
  );
}

export function CtaBand({ s, boxedTop }) {
  return (
    <section className={`section ${boxedTop}`}><div className="container">
      <div className="cta-band"><div className="row align-items-center g-4 position-relative" style={{ zIndex: 1 }}>
        <div className="col-lg-7"><h2 className="mb-2">{s.title}</h2>{s.text && <p className="mb-0">{s.text}</p>}</div>
        <div className="col-lg-5 d-flex flex-wrap gap-2 justify-content-lg-end">
          {s.primary_label && <SmartLink url={s.primary_url} className="btn btn-wa btn-lg">{s.primary_label}</SmartLink>}
          {s.secondary_label && <SmartLink url={s.secondary_url} className="btn btn-light btn-lg">{s.secondary_label}</SmartLink>}
        </div>
      </div></div>
    </div></section>
  );
}

export function Facilities({ s }) {
  return (
    <Section s={s}>
      <SectionHead s={s} center />
      <div className="row g-4">
        {(s.items || []).map((it, i) => (
          <div key={i} className="col-sm-6 col-lg-4"><div className="ll-card">
            <div className="icon-wrap"><Icon icon={it.icon} /></div><h3>{it.title}</h3><p className="mb-0">{it.text}</p>
          </div></div>
        ))}
      </div>
    </Section>
  );
}

const VARIANT = { accent: { bg: '#fdecec', color: 'var(--ll-accent)', btn: 'btn-accent' }, wa: { bg: '#e6f9ee', color: 'var(--ll-wa-dark)', btn: 'btn-wa' }, primary: { btn: 'btn-primary' } };

export function ActionCards({ s }) {
  const items = s.items || [];
  return (
    <Section s={s}>
      <SectionHead s={s} center />
      <div className="row g-4">
        {items.map((it, i) => {
          const v = VARIANT[it.variant] || VARIANT.primary;
          return (
            <div key={i} className={`col-md-${items.length >= 3 ? 4 : 6}`}><div className="contact-card h-100 d-flex flex-column">
              <div className="ci" style={v.bg ? { background: v.bg, color: v.color } : undefined}><i className={`bi ${it.icon}`} /></div>
              <h3 className="h5">{it.title}</h3><p className="text-muted-ll">{it.text}</p>
              {it.button_label && <SmartLink url={it.button_url} className={`btn ${v.btn} align-self-start mt-auto`}>{it.button_label}</SmartLink>}
            </div></div>
          );
        })}
      </div>
    </Section>
  );
}

export function RichText({ s }) {
  return (
    <Section s={s}>
      <div className={s.narrow === false ? '' : 'col-lg-9 mx-auto'}>
        <SectionHead s={s} center />
        <div className="post-body" dangerouslySetInnerHTML={{ __html: s.body_html || '' }} />
      </div>
    </Section>
  );
}

function youtubeId(url = '') {
  const m = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
  return m ? m[1] : null;
}

export function Video({ s }) {
  const id = youtubeId(s.url);
  return (
    <Section s={s}>
      <SectionHead s={s} center />
      {id ? <div className="ratio ratio-16x9 map-wrap col-lg-10 mx-auto">
        <iframe src={`https://www.youtube-nocookie.com/embed/${id}`} title={s.title || 'Video'} loading="lazy" allowFullScreen />
      </div> : <p className="text-center text-muted-ll">Add a YouTube link to show a video here.</p>}
    </Section>
  );
}

export function MapSection({ s }) {
  return (
    <section className="pb-5"><div className="container"><div className="map-wrap">
      <iframe src={`https://maps.google.com/maps?q=${encodeURIComponent(s.query || '')}&z=15&output=embed`} title="Map showing hospital location"
        loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen style={s.height ? { height: Number(s.height) } : undefined} />
    </div></div></section>
  );
}
