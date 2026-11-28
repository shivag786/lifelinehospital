/*
 * Titles and meta descriptions carried over from the live WordPress/Yoast site
 * (https://lifelinesuperspecialityhospital.com, captured 2026-11-18). Only pages where Yoast had a custom,
 * keyword-targeted value are listed. Where the old site used a generic "Name - Lifeline Hospital" title,
 * the new site's own "Name in Jhansi | ..." title is kept because it is stronger.
 *
 *   npm run db:seo            apply to the existing database (overwrites these fields only for the rows listed)
 *
 * It also runs automatically after a fresh seed (setup.js).
 */
import { pathToFileURL } from 'node:url';

export const LIVE_META = {
  pages: {
    home: {
      meta_title: 'Top Heart & Multi-Speciality Hospital in Jhansi | Best Hospital in UP',
      meta_description: 'LifeLine Hospital is one of the best heart and multi-speciality hospitals in Jhansi, U.P., with expert care. Your health is our priority.'
    },
    about: {
      meta_title: 'Best Super Speciality And Heart Hospital, Jhansi | Book Appointment',
      meta_description: 'Lifeline Super-Speciality and Heart Hospital in Jhansi, offering healthcare services with expert doctors, advanced treatment, and patient-centered care'
    },
    services: {
      meta_title: 'Medical Services in Jhansi | Lifeline Super Speciality Hospital',
      meta_description: 'Discover a wide range of medical services in Jhansi at Lifeline Super Speciality Hospital, including cardiology, surgery, diagnostics, and emergency care. Visit us today'
    }
  },
  services: {
    angioplasty: {
      meta_title: 'Advanced Angioplasty in Jhansi | Lifeline Super Speciality Hospital',
      meta_description: 'Get expert angioplasty in Jhansi at Lifeline Super Speciality Hospital. Our specialists provide advanced heart care with state-of-the-art facilities.'
    },
    angiography: {
      meta_title: 'Angiography in Jhansi | Lifeline Super Speciality Hospital',
      meta_description: 'Looking for angiography in Jhansi? Lifeline Super Speciality Hospital offers accurate heart diagnostics with advanced angiography services. Book your test today.'
    },
    pacemaker: {
      meta_title: 'Pacemaker Implant in Jhansi | Lifeline Super Speciality Hospital',
      meta_description: 'Need a pacemaker in Jhansi? Lifeline Super Speciality Hospital offers expert pacemaker implant services with top cardiologists. Ensure your heart health today!'
    },
    'open-heart-bypass-surgery': {
      meta_title: 'Bypass Surgery in Jhansi | Lifeline Super Speciality Hospital',
      meta_description: 'Looking for bypass surgery in Jhansi? Lifeline Super Speciality Hospital offers expert cardiac care and advanced heart surgery. Book your consultation with top surgeons today'
    },
    'treadmill-test': {
      meta_title: 'Treadmill Test in Jhansi | Lifeline Super Speciality Hospital',
      meta_description: 'Get reliable treadmill tests in Jhansi at Lifeline Super Speciality Hospital. Our expert team provides accurate heart health assessments. Schedule your test today'
    },
    ambulance: {
      meta_title: '24 Hrs Ambulance Service in Jhansi | Lifeline Hospital',
      meta_description: 'Get 24 hrs ambulance service in Jhansi with Lifeline Super Speciality Hospital. Fast, reliable emergency medical transport available around the clock.'
    },
    '24-hour-pathology': { meta_description: 'Get accurate 24-hour pathology and diagnostic tests in Jhansi. Lifeline Hospital offers round-the-clock blood, urine, and molecular testing with advanced technology and expert care.' },
    '24-hour-pharmacy': { meta_description: 'Access medicines anytime at Lifeline Hospital’s 24-hour pharmacy in Jhansi. Convenient, reliable, and well-stocked pharmacy services for all patients.' },
    '2d-echo-color-doppler': { meta_description: 'Get accurate 2D Echo Color Doppler tests at Lifeline Hospital, Jhansi. Advanced cardiac imaging for precise diagnosis and heart health monitoring.' },
    anaesthesia: { meta_description: 'Safe and expert anesthesia services in Jhansi for surgeries and medical procedures. Experienced anesthesiologists ensuring pain-free care at Lifeline Hospital.' },
    colonoscopy: { meta_description: 'Painless colonoscopy test in Jhansi for colon cancer screening, bleeding, and abdominal issues. Performed by expert gastro specialists at Lifeline Hospital.' },
    'ct-scan': { meta_description: 'Get accurate CT Scan in Jhansi with advanced imaging technology. 24x7 diagnostic services for brain, chest, abdomen, and trauma cases at Lifeline Hospital.' },
    dialysis: { meta_description: 'Safe and affordable dialysis in Jhansi with 24x7 medical supervision. Advanced hemodialysis units and nephrology care at Lifeline Super-speciality Hospital.' },
    dietitian: { meta_description: 'Expert dietitian and nutritionist in Jhansi for personalized diet plans, weight management, diabetes care, and heart-healthy nutrition at Lifeline Hospital.' }
  },
  posts: {
    'ayushman-card-lifeline-hospital-jhansi': { meta_description: 'Get cashless treatment at Lifeline Hospital, Jhansi using Ayushman Card. Check eligibility, services covered, and step-by-step registration process under Ayushman Bharat PM-JAY scheme.' },
    'fatty-liver-diabetes-heart-disease': { meta_description: 'जानिए फैटी लिवर क्या है, यह डायबिटीज और हार्ट डिजीज कैसे बढ़ाता है, लक्षण, जांच, इलाज और बचाव के वैज्ञानिक तरीके हिंदी में।' },
    'mental-health-stress-management': { meta_description: 'मानसिक स्वास्थ्य क्या है? जानिए तनाव, चिंता और डिप्रेशन के कारण, लक्षण, घरेलू उपाय और कब डॉक्टर से मिलना ज़रूरी है – पूरी जानकारी हिंदी में।' },
    'best-neurologist-in-jhansi': {
      meta_title: 'Best Neurologist in Jhansi: Lifeline Hospital Expert Brain and Nerve Care | Neurology Treatment in Jhansi',
      meta_description: 'Discover why Lifeline Super-speciality Hospital is the best neurology hospital in Jhansi, offering expert care from the best neurologist in Jhansi for strokes, seizures, and more.'
    },
    'poor-sleep-heart-brain-immune-system': { meta_description: 'Poor sleep can damage your heart, brain, and immune system. Learn causes, health risks, symptoms, and expert tips to improve sleep quality.' }
  }
};

const TABLES = { pages: 'pages', services: 'services', posts: 'blog_posts' };

/** Applies LIVE_META. `q(sql, params)` must return the result rows/info (mysql2 style). Returns the number of rows updated. */
export async function applyLiveMeta(q) {
  let n = 0;
  for (const [group, rows] of Object.entries(LIVE_META)) {
    for (const [slug, fields] of Object.entries(rows)) {
      const r = await q(`UPDATE ${TABLES[group]} SET ? WHERE slug = ?`, [fields, slug]);
      n += r.affectedRows || 0;
    }
  }
  return n;
}

// CLI: npm run db:seo
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const mysql = (await import('mysql2/promise')).default;
  const { config } = await import('../src/config.js');
  const db = await mysql.createConnection({ ...config.db, charset: 'utf8mb4' });
  const n = await applyLiveMeta(async (sql, params) => (await db.query(sql, params))[0]);
  console.log(`SEO titles/descriptions from the live site applied to ${n} rows.`);
  await db.end();
}
