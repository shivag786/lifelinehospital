/*
 * December 2026 content update: new doctor photos, the new building photo, insurance logos on the doctors page and a
 * map at the bottom of the home page. Runs once per database (see MIGRATIONS in setup.js); every step is safe to repeat.
 */
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../src/config.js';

const OLD_BUILDING = '/assets/images/building.jpg';
const BUILDING = '/assets/images/hospital-building.jpg';             // 16:9, sky on the left for text
const BUILDING_FRONT = '/assets/images/hospital-building-front.jpg'; // 4:3, building fills the frame

// In display order; `match` finds the doctor by name. Photos are the web-size copies (.webp) next to the originals in DoctorsNew.
const DOCTORS = [
  { match: '%Praveen Jain%', photo: 'Img-04' },
  { match: '%Shailesh%Yadav%', photo: 'Img-03' },
  { match: '%Yogesh Dwivedi%', photo: 'Img-06' },
  { match: '%Sanjay Choubey%', photo: 'Img-05' },
  { match: '%Akash Tamrakar%', photo: 'Img-01' },
  { match: '%Neeraj Kheda%', photo: 'Img-02' },
  { match: '%Savita Mishra%', photo: 'Img-07' },
  { match: '%Bhupendra Kumar%', photo: 'Img-08',
    create: { name: 'Dr. Bhupendra Kumar', slug: 'bhupendra-kumar', specialization: 'Pulmonary & Critical Care', qualification: 'MBBS, MD' } }
];

const LOGOS = [
  ['ayushman-bharat-pmjay', 'Ayushman Bharat PM-JAY'], ['up-power-corporation', 'U.P. Power Corporation Limited'], ['vidal-health', 'Vidal Health TPA'],
  ['north-central-railway', 'North Central Railway'], ['igfri', 'IGFRI'], ['echs', 'ECHS'], ['star-health', 'Star Health Insurance'],
  ['icici-lombard', 'ICICI Lombard'], ['bhel', 'BHEL'], ['bsnl', 'BSNL'], ['fhpl', 'FHPL'], ['health-india-tpa', 'Health India Insurance TPA'],
  ['vipul-medcorp', 'Vipul MedCorp TPA'], ['tata-aig', 'Tata AIG Insurance'], ['galaxy-health', 'Galaxy Health Insurance'],
  ['future-generali', 'Future Generali'], ['aditya-birla-health', 'Aditya Birla Health Insurance'], ['safeway-tpa', 'Safeway Insurance TPA'],
  ['universal-sompo', 'Universal Sompo General Insurance'], ['niva-bupa', 'Niva Bupa Health Insurance'], ['ericson-tpa', 'Ericson Insurance TPA'],
  ['care-health', 'Care Health Insurance'], ['medsave', 'MedSave'], ['hdfc-ergo', 'HDFC ERGO Health'], ['sbi-general', 'SBI General Insurance'],
  ['reliance-general', 'Reliance General Insurance'], ['md-india', 'MDIndia Healthcare Services'], ['link-k-tpa', 'Link-K Insurance TPA'],
  ['rlbcau', 'Rani Lakshmi Bai Central Agricultural University'], ['volo-health', 'Volo Health Insurance TPA'], ['chola-ms', 'Chola MS General Insurance']
].map(([file, label]) => ({ image: `/assets/images/insurance/${file}.webp`, label }));

const INSURANCE = {
  title: 'Cashless treatment available under health insurance', items: LOGOS,
  phone_label: 'For cashless facility, contact:', phone: '+91-75189-10666'
};
const HOME_MAP = {
  eyebrow: 'Find us', title: 'Visit Lifeline Hospital', height: 420,
  query: 'Lifeline Superspeciality Hospital and Heart Centre, Kanpur Road, Jhansi'
};

/** @param q async (sql, params) => rows */
export async function applyDecember2026(q) {
  const pageId = async (slug) => (await q('SELECT id FROM pages WHERE slug = ?', [slug]))[0]?.id;

  // Doctors: new photos, pictured doctors first, and all of them on the home page.
  for (const d of DOCTORS) {
    const photo = `/assets/images/DoctorsNew/${d.photo}.webp`;
    const row = (await q('SELECT id FROM doctors WHERE name LIKE ? ORDER BY id LIMIT 1', [d.match]))[0];
    if (row) await q('UPDATE doctors SET photo = ?, is_featured = 1 WHERE id = ?', [photo, row.id]);
    else if (d.create) await q('INSERT INTO doctors SET ?', [{ ...d.create, photo, is_featured: 1, position: 999 }]);
  }
  const rank = (name) => {
    const i = DOCTORS.findIndex((d) => new RegExp(d.match.replace(/^%|%$/g, '').replace(/%/g, '.*'), 'i').test(name));
    return i < 0 ? DOCTORS.length : i;
  };
  const all = await q('SELECT id, name FROM doctors ORDER BY position, id');
  const ordered = all.map((d, i) => ({ ...d, i })).sort((a, b) => rank(a.name) - rank(b.name) || a.i - b.i);
  for (const [i, d] of ordered.entries()) await q('UPDATE doctors SET position = ? WHERE id = ?', [i + 1, d.id]);

  // Building photo in every section, service header, the gallery and the social sharing image.
  for (const s of await q('SELECT id, type, settings FROM page_sections WHERE settings LIKE ?', ['%/building.jpg%'])) {
    const json = typeof s.settings === 'string' ? s.settings : JSON.stringify(s.settings);
    await q('UPDATE page_sections SET settings = ? WHERE id = ?',
      [json.replaceAll(OLD_BUILDING, s.type === 'about_intro' ? BUILDING_FRONT : BUILDING), s.id]);
  }
  await q('UPDATE services SET header_image = ? WHERE header_image = ?', [BUILDING, OLD_BUILDING]);
  await q('UPDATE gallery SET image = ? WHERE image = ?', [BUILDING_FRONT, OLD_BUILDING]);
  await q("UPDATE settings SET `value` = REPLACE(`value`, ?, ?) WHERE `key` = 'seo'", [OLD_BUILDING, BUILDING]);

  // Home: eight doctors, and the map as the last section above the footer.
  const home = await pageId('home');
  if (home) {
    for (const s of await q("SELECT id, settings FROM page_sections WHERE page_id = ? AND type = 'doctors_grid'", [home])) {
      const settings = typeof s.settings === 'string' ? JSON.parse(s.settings) : s.settings;
      if (settings.source === 'featured' && Number(settings.limit) === 4) {
        await q('UPDATE page_sections SET settings = ? WHERE id = ?', [JSON.stringify({ ...settings, limit: DOCTORS.length }), s.id]);
      }
    }
    if (!(await q("SELECT id FROM page_sections WHERE page_id = ? AND type = 'map'", [home])).length) {
      const [{ last }] = await q('SELECT MAX(position) AS last FROM page_sections WHERE page_id = ?', [home]);
      await q('INSERT INTO page_sections SET ?', [{ page_id: home, type: 'map', label: 'Google map', settings: JSON.stringify(HOME_MAP), position: (last || 0) + 1 }]);
    }
  }

  // Doctors page: insurance logos right after the list, and the new number of consultants.
  const doctors = await pageId('doctors');
  if (doctors) {
    if (!(await q("SELECT id FROM page_sections WHERE page_id = ? AND type = 'insurance_logos'", [doctors])).length) {
      const grid = (await q("SELECT position FROM page_sections WHERE page_id = ? AND type = 'doctors_grid' ORDER BY position DESC LIMIT 1", [doctors]))[0];
      const [{ last }] = await q('SELECT MAX(position) AS last FROM page_sections WHERE page_id = ?', [doctors]);
      const position = (grid?.position ?? last ?? 0) + 1;
      await q('UPDATE page_sections SET position = position + 1 WHERE page_id = ? AND position >= ?', [doctors, position]);
      await q('INSERT INTO page_sections SET ?', [{ page_id: doctors, type: 'insurance_logos', label: 'Insurance & TPA logos', settings: JSON.stringify(INSURANCE), position }]);
    }
    const [{ n }] = await q('SELECT COUNT(*) AS n FROM doctors WHERE is_active = 1');
    if (n === 37) {
      await q("UPDATE page_sections SET settings = REPLACE(settings, '36 experienced consultants', '37 experienced consultants') WHERE page_id = ?", [doctors]);
      await q("UPDATE pages SET meta_description = REPLACE(meta_description, '36 experienced consultants', '37 experienced consultants') WHERE id = ?", [doctors]);
    }
  }

  // Make the new images selectable in the admin media library.
  const files = [BUILDING, BUILDING_FRONT, ...DOCTORS.map((d) => `/assets/images/DoctorsNew/${d.photo}.webp`), ...LOGOS.map((l) => l.image)];
  for (const url of files) {
    const rel = url.replace('/assets/', '');
    const file = path.join(config.legacyAssetsDir, rel);
    if (!fs.existsSync(file) || (await q('SELECT id FROM media WHERE url = ?', [url])).length) continue;
    await q('INSERT INTO media SET ?', [{ filename: rel, original_name: rel.replace(/^images\//, ''), url,
      mime: url.endsWith('.webp') ? 'image/webp' : 'image/jpeg', size: fs.statSync(file).size }]);
  }
}

const NABH_SLIDE = {
  image: '/assets/images/hospital-banner.jpg', logo: '/assets/images/nabh.png', logo_alt: 'NABH accredited',
  badge: 'Recognised Healthcare Excellence', title: 'Full NABH Accredited Super Speciality Hospital in Jhansi', highlight: '',
  subtitle: 'Delivering advanced medical care with a commitment to patient safety, quality standards and clinical excellence through experienced specialists and modern healthcare facilities.',
  primary_label: 'Book an Appointment', primary_url: 'whatsapp:Hello Lifeline Hospital, I would like to book an appointment.',
  secondary_label: 'Explore Our Services', secondary_url: '/services'
};

const HEART_SLIDE = {
  image: '/assets/images/open-heart-surgery-banner.jpg',
  badge: 'Advanced Cardiac & Heart Care', title: "Jhansi's Only Hospital for Advanced Open Heart Surgery", highlight: '',
  subtitle: 'Specialised cardiac care with advanced open heart surgery, bypass surgery and valve replacement, backed by an experienced cardiac surgical team.',
  primary_label: 'Consult Our Heart Specialists', primary_url: 'whatsapp:Hello Lifeline Hospital, I would like to consult a heart specialist.',
  secondary_label: 'View All Cardiac Services', secondary_url: '/services'
};

/** Replaces the first slide of the home page hero with the NABH banner, the bypass slide with the open heart surgery banner, and moves the angiography slide to the end. */
export async function applyNabhBanner(q) {
  const hero = (await q(`SELECT s.id, s.settings FROM page_sections s JOIN pages p ON p.id = s.page_id
    WHERE p.slug = 'home' AND s.type = 'hero_carousel' ORDER BY s.position LIMIT 1`))[0];
  if (hero) {
    const settings = typeof hero.settings === 'string' ? JSON.parse(hero.settings) : hero.settings;
    const others = (settings.slides || []).slice(1);
    const isBypass = (x) => /^open heart bypass/i.test(x.title || '');
    const isAngio = (x) => /^angiography/i.test(x.title || '');
    settings.slides = [NABH_SLIDE, ...others.filter((x) => !isAngio(x)).map((x) => (isBypass(x) ? HEART_SLIDE : x)), ...others.filter(isAngio)]; // angiography slide goes last
    await q('UPDATE page_sections SET settings = ? WHERE id = ?', [JSON.stringify(settings), hero.id]);
  }
  for (const { image } of [NABH_SLIDE, HEART_SLIDE]) {
    const name = path.basename(image);
    const file = path.join(config.legacyAssetsDir, 'images', name);
    if (!fs.existsSync(file) || (await q('SELECT id FROM media WHERE url = ?', [image])).length) continue;
    await q('INSERT INTO media SET ?', [{ filename: `images/${name}`, original_name: name, url: image, mime: 'image/jpeg', size: fs.statSync(file).size }]);
  }
}

const MICS_SLIDE = {
  image: '/assets/images/mics-surgery-banner.jpg',
  badge: 'A New Milestone in Cardiac Surgery', title: 'First Successful MICS Surgery at Lifeline Hospital, Jhansi', highlight: '',
  subtitle: 'A remarkable achievement in advanced cardiac care with successful Mitral Valve Replacement and Tricuspid Valve Repair through Minimally Invasive Cardiac Surgery (MICS).',
  points: '46-Year-Old Male Patient\nMitral Valve Replacement + Tricuspid Valve Repair\nAyushman Bharat – Cashless Treatment',
  video_url: '/assets/videos/mics-surgery.mp4', video_label: 'Watch the Video',
  primary_label: 'Explore Cardiac Care', primary_url: '/services/open-heart-bypass-surgery',
  secondary_label: 'Book a Consultation', secondary_url: 'whatsapp:Hello Lifeline Hospital, I would like to book a consultation with a heart specialist.'
};

/** Adds the first MICS surgery banner as the third slide of the home page hero; the other slides stay as they are. */
export async function applyMicsBanner(q) {
  const hero = (await q(`SELECT s.id, s.settings FROM page_sections s JOIN pages p ON p.id = s.page_id
    WHERE p.slug = 'home' AND s.type = 'hero_carousel' ORDER BY s.position LIMIT 1`))[0];
  if (hero) {
    const settings = typeof hero.settings === 'string' ? JSON.parse(hero.settings) : hero.settings;
    const slides = (settings.slides || []).filter((x) => x.image !== MICS_SLIDE.image);
    slides.splice(2, 0, MICS_SLIDE);
    await q('UPDATE page_sections SET settings = ? WHERE id = ?', [JSON.stringify({ ...settings, slides }), hero.id]);
  }
  const name = path.basename(MICS_SLIDE.image);
  const file = path.join(config.legacyAssetsDir, 'images', name);
  if (!fs.existsSync(file) || (await q('SELECT id FROM media WHERE url = ?', [MICS_SLIDE.image])).length) return;
  await q('INSERT INTO media SET ?', [{ filename: `images/${name}`, original_name: name, url: MICS_SLIDE.image, mime: 'image/jpeg', size: fs.statSync(file).size }]);
}
