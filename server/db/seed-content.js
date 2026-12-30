/*
 * Page layouts and site settings for the initial seed, taken from the original static site.
 * Button URLs support three forms: "whatsapp:<message>", "tel:<number>" and normal links.
 */
import { SEO_DEFAULTS } from '../src/seo-defaults.js';

export const SETTINGS = {
  site: {
    name: 'Lifeline Superspeciality Hospital & Heart Centre',
    short_name: 'Lifeline Hospital',
    logo: '/assets/images/logo.png',
    favicon: '/assets/images/icon-192.png',
    footer_about: "Your heart's home for advanced care. Compassionate experts, cutting-edge treatments. Serving Bundelkhand since 2001.",
    copyright: 'Lifeline Superspeciality Hospital & Heart Centre. All rights reserved.',
    credit: 'Developed & Marketing by Shammtech IT Solution',
    nav_button_label: 'Book Appointment'
  },
  contact: {
    phone: '+91 7309055947',
    whatsapp: '917309055947',
    emergency: '+91 7860026571',
    ambulance: '+91 8765301018',
    cardiac_emergency: '+91 9151555179',
    tpa: '+91 7518910666',
    email: 'lifeline_hospitaljhs@rediffmail.com',
    address: 'Kanpur Road, Bundelkhand University, Jhansi, Uttar Pradesh 284128',
    short_address: 'Kanpur Road, Jhansi (U.P.)',
    hours: 'Open 24x7, all days',
    map_query: 'Lifeline Superspeciality Hospital and Heart Centre, Kanpur Road, Jhansi'
  },
  social: {
    facebook: 'https://www.facebook.com/jhansilifeline/',
    instagram: 'https://www.instagram.com/lifeline_hospital_/',
    youtube: '', twitter: '', linkedin: ''
  },
  topbar: { show: true, hours_text: 'Open 24x7' },
  // Includes the Search Console verification codes and Google tag IDs from the live WordPress site.
  seo: { ...SEO_DEFAULTS },
  booking: {
    greeting: 'Hello Lifeline Hospital, I would like to book an appointment.',
    save_to_db: true,
    chatbot_enabled: true,
    floating_buttons: true
  }
};

export const MENUS = {
  header: [
    { label: 'Home', url: '/' }, { label: 'About Us', url: '/about' }, { label: 'Departments', url: '/departments' },
    { label: 'Services', url: '/services' }, { label: 'Our Doctors', url: '/doctors' }, { label: 'Blog', url: '/blog' },
    { label: 'Contact', url: '/contact' }
  ],
  footer_links: [
    { label: 'Home', url: '/' }, { label: 'About Us', url: '/about' }, { label: 'Departments', url: '/departments' },
    { label: 'Services', url: '/services' }, { label: 'Our Doctors', url: '/doctors' }, { label: 'Blog', url: '/blog' },
    { label: 'Contact', url: '/contact' }
  ],
  footer_services: [
    { label: 'Open Heart Bypass Surgery', url: '/services/open-heart-bypass-surgery' }, { label: 'Angioplasty', url: '/services/angioplasty' },
    { label: 'Angiography', url: '/services/angiography' }, { label: 'Pacemaker', url: '/services/pacemaker' },
    { label: '2D Echo Color Doppler', url: '/services/2d-echo-color-doppler' }, { label: 'Treadmill Test (TMT)', url: '/services/treadmill-test' },
    { label: 'Holter Monitoring', url: '/services/holter-monitoring' }
  ]
};

/** Doctor specialisation -> department, for specialisations whose wording differs from the department name. */
export const HOME_DEPT_SPEC_MAP = {
  'Chief Cardiologist': 'Cardiology', 'Interventional Cardiology': 'Cardiology', 'General Surgery': 'General & Laparoscopic Surgery',
  Paediatrics: 'Child Disease (Paediatrics)', Psychiatry: 'Psychology & Psychiatry', Psychology: 'Psychology & Psychiatry'
};

const WA_BOOK = 'whatsapp:Hello Lifeline Hospital, I would like to book an appointment.';
const WA_HELP = 'whatsapp:Hello Lifeline Hospital, I need help choosing the right specialist.';
const WA_MORE = 'whatsapp:Hello Lifeline Hospital, I would like to know more about your hospital.';
const WA_AYUSHMAN = 'whatsapp:Hello Lifeline Hospital, I would like to enquire about *Ayushman Card / cashless treatment*. Please share the details.';

const WHY_ITEMS = [
  { icon: '/assets/images/icons/Dedicated-team.png', title: 'Dedicated team', text: 'Experienced doctors, nurses and support staff committed to personalised care.' },
  { icon: '/assets/images/icons/patient-centered.png', title: 'Patient-centred approach', text: 'We listen to your concerns, answer your questions and involve you in every step of treatment.' },
  { icon: '/assets/images/icons/state-of-the-art-facilities.png', title: 'State-of-the-art facilities', text: 'Cath lab, modular OTs, ICCU, ICU, MICU, SICU, NICU and dialysis under one roof.' }
];
const STATS = { items: [
  { value: '2001', suffix: '', label: 'Serving since', animate: false },
  { value: '100000', suffix: '+', label: 'Satisfied patients', animate: true },
  { value: '100', suffix: '+', label: 'Hospital beds', animate: true },
  { value: '36', suffix: '+', label: 'Specialist doctors', animate: true }
] };
const ACCREDITATION = {
  eyebrow: 'Empanelment', title: 'Quality you can trust, cashless care you can use',
  items: [
    { image: '/assets/images/nabh.png', icon: '', label: 'NABH logo' },
    { image: '/assets/images/qci.png', icon: '', label: 'Quality Council of India logo' },
    { image: '', icon: 'bi-shield-check', label: 'Ayushman Bharat\nPM-JAY' },
    { image: '', icon: 'bi-credit-card-2-front', label: 'TPA / Cashless\nMediclaim' }
  ]
};
const AYUSHMAN = {
  eyebrow: 'Ayushman Card accepted', title: 'Cashless treatment up to ₹5 lakh with your Ayushman Card',
  text: 'Eligible families can get cashless treatment at Lifeline Hospital under Ayushman Bharat (PM-JAY). We also accept major health insurance and TPA cashless claims.',
  image: '/assets/images/ayushman-card.jpg',
  primary_label: 'Check eligibility on WhatsApp', primary_url: WA_AYUSHMAN, secondary_label: 'TPA Desk', secondary_url: 'tel:+917518910666'
};
export const SOCIAL_FEED = {
  eyebrow: 'Stay connected', title: 'Follow Lifeline on social media',
  lead: 'Health tips, free camps, hospital news and patient stories, straight from our Facebook and Instagram pages.',
  show_facebook: true, show_instagram: true, facebook_height: 600, instagram_limit: 9, instagram_columns: '3'
};

const CTA_SPECIALIST = {
  title: 'Need help choosing the right specialist?',
  text: 'Message us on WhatsApp and our team will guide you to the right doctor, share costs and book your appointment.',
  primary_label: 'Chat on WhatsApp', primary_url: WA_HELP, secondary_label: '+91 7309055947', secondary_url: 'tel:+917309055947'
};

export const PAGES = [
  {
    title: 'Home', slug: 'home',
    meta_title: 'Lifeline Superspeciality Hospital & Heart Centre, Jhansi | Best Heart Hospital in UP',
    meta_description: 'Lifeline Superspeciality Hospital & Heart Centre, Jhansi: heart & multi-speciality hospital since 2001 with cath lab, bypass surgery, ICU, dialysis and 24x7 emergency. Book on WhatsApp.',
    sections: [
      { type: 'hero_carousel', label: 'Hero slider', settings: { interval: 6500, slides: [
        { image: '/assets/images/building.jpg', badge: 'Since 2001 · Jhansi', title: "Bundelkhand's trusted heart & multi-speciality hospital", highlight: 'heart',
          subtitle: 'Senior cardiologists, cardiac surgeons and 30+ specialists with fully equipped ICCU, ICU, MICU, SICU, NICU and dialysis, open 24x7.',
          primary_label: 'Book on WhatsApp', primary_url: WA_BOOK, secondary_label: 'Emergency: +91 7860026571', secondary_url: 'tel:+917860026571' },
        { image: '/assets/images/cath-lab-procedure.jpg', badge: 'Advanced cardiac care', title: 'Angiography, angioplasty & pacemaker in our modern cath lab', highlight: '',
          subtitle: 'Fast, precise heart procedures by an experienced interventional team, including emergency angioplasty for heart attacks.',
          primary_label: 'Enquire about Angioplasty', primary_url: 'whatsapp:Hello Lifeline Hospital, I would like to enquire about *Angioplasty*. Please share the details.',
          secondary_label: 'View all services', secondary_url: '/services' },
        { image: '/assets/images/team.jpg', badge: 'Expert team', title: 'Open heart bypass & valve surgery you can trust', highlight: '',
          subtitle: 'Our CTVS team performs bypass (CABG), AVR, MVR and DVR surgeries with dedicated post-operative cardiac ICU care.',
          primary_label: 'Talk to us on WhatsApp', primary_url: 'whatsapp:Hello Lifeline Hospital, I would like to enquire about *Open Heart Bypass Surgery*. Please share the details.',
          secondary_label: 'Meet our doctors', secondary_url: '/doctors' }
      ] } },
      { type: 'quick_actions', label: 'Quick action cards', settings: { items: [
        { icon: 'bi-whatsapp', variant: 'wa', title: 'Book an appointment', text: "Send us a message and we'll confirm your slot.", link_label: 'Message on WhatsApp', link_url: WA_BOOK },
        { icon: 'bi-heart-pulse', variant: 'accent', title: '24x7 Emergency', text: 'Heart attack, accident or critical illness? Call now.', link_label: '+91 7860026571', link_url: 'tel:+917860026571' },
        { icon: 'bi-truck-front', variant: '', title: 'Ambulance service', text: 'Round-the-clock ambulance for emergencies & transfers.', link_label: '+91 8765301018', link_url: 'tel:+918765301018' },
        { icon: 'bi-shield-check', variant: '', title: 'Ayushman & cashless', text: 'Ayushman Card and TPA cashless treatment available.', link_label: 'Ask on WhatsApp', link_url: WA_AYUSHMAN }
      ] } },
      { type: 'about_intro', label: 'Who we are', settings: {
        eyebrow: 'Who we are', title: 'Lifeline Superspeciality Hospital & Heart Centre', image_side: 'left',
        body_html: '<p>Located in Jhansi, Uttar Pradesh and serving people since 2001, Lifeline is a reputed name in the Bundelkhand region, caring for a population of about 2.5 crore across 6–7 districts of U.P. and M.P.</p><p>We are a heart and multi-speciality hospital with highly experienced doctors and the expertise to handle simple and complex treatments alike.</p>',
        image: '/assets/images/building.jpg', image_small: '/assets/images/patient-care.jpg', badge_value: '25+', badge_label: 'years of care',
        checklist: ['Fully equipped ICCU & ICU', 'MICU, SICU & NICU', 'Modern cath lab', 'Dialysis unit', '24-hour pathology & pharmacy', '24x7 ambulance'].map((text) => ({ text })),
        primary_label: 'More about us', primary_url: '/about', secondary_label: 'Ask a question', secondary_url: WA_MORE } },
      { type: 'stats', label: 'Counters', settings: STATS },
      { type: 'departments_grid', label: 'Departments', settings: {
        bg: 'soft', eyebrow: 'Our departments', title: 'Specialist care under one roof', header_style: 'split',
        lead: 'From the heart to the brain, bones to kidneys, our specialists cover every major field of medicine.',
        source: 'home', limit: 8, button_label: 'All departments', button_url: '/departments' } },
      { type: 'services_grid', label: 'Featured heart services', settings: {
        eyebrow: 'Heart centre', title: 'Advanced cardiac services', header_style: 'center',
        lead: 'Message us on WhatsApp to get details, cost estimates and appointment slots for any service.',
        source: 'home', limit: 4, style: 'feature', columns: 4, button_label: 'Explore all {count} services', button_url: '/services' } },
      { type: 'why_choose', label: 'Why choose us', settings: {
        bg: 'soft', eyebrow: 'Why choose Lifeline', title: 'Your health and satisfaction are our top priorities',
        text: 'We take the time to listen, explain and involve you in every step of your treatment journey.', items: WHY_ITEMS, image_side: 'right',
        images: [{ image: '/assets/images/operation-theatre.jpg' }, { image: '/assets/images/icu-ward.jpg' }, { image: '/assets/images/private-room-2.jpg' }] } },
      { type: 'doctors_grid', label: 'Senior doctors', settings: {
        eyebrow: 'Our specialists', title: 'Meet our senior doctors', source: 'featured', limit: 4, columns: 4,
        button_label: 'All {count} doctors', button_url: '/doctors' } },
      { type: 'banner', label: 'Ayushman banner', settings: AYUSHMAN },
      { type: 'blog_list', label: 'Latest articles', settings: {
        bg: 'soft', eyebrow: 'Health blog', title: 'Tips from our doctors', lead: 'Simple, trusted health advice in English and Hindi.',
        limit: 3, show_filters: false, show_featured: false, button_label: 'All articles', button_url: '/blog' } },
      { type: 'testimonials', label: 'Testimonials', settings: { eyebrow: 'Testimonials', title: 'What our patients say', limit: 6, interval: 7000 } },
      { type: 'faq', label: 'FAQ', settings: {
        bg: 'soft', eyebrow: 'FAQ', title: 'Frequently asked questions', text: "Can't find your answer? Our assistant and front desk are available 24x7.",
        button_label: 'Ask on WhatsApp', button_url: 'whatsapp:Hello Lifeline Hospital, I have a question.',
        image: '/assets/images/patient-support.jpg', group: 'general', limit: 10 } },
      { type: 'social_feed', label: 'Facebook & Instagram', settings: SOCIAL_FEED },
      { type: 'accreditation', label: 'Empanelment logos', settings: ACCREDITATION },
      { type: 'cta_band', label: 'Call to action', settings: CTA_SPECIALIST }
    ]
  },
  {
    title: 'About Us', slug: 'about',
    meta_title: 'About Lifeline Hospital Jhansi | Heart & Multi-speciality Hospital since 2001',
    meta_description: 'Learn about Lifeline Superspeciality Hospital & Heart Centre, Jhansi: serving Bundelkhand since 2001 with ICCU, ICU, NICU, dialysis and expert doctors.',
    sections: [
      { type: 'page_header', label: 'Page header', settings: { title: 'About Lifeline Hospital', subtitle: 'Best heart and multi-speciality hospital in Jhansi, U.P., serving people since 2001.', image: '/assets/images/building.jpg' } },
      { type: 'about_intro', label: 'Our story', settings: {
        eyebrow: 'Our story', title: 'Caring for Bundelkhand for over two decades', image_side: 'right',
        body_html: '<p>Lifeline Superspeciality Hospital &amp; Heart Centre is located on Kanpur Road, Jhansi. Since 2001 it has grown into a reputed name in the Bundelkhand region, serving a densely populated belt of approximately <strong>2.5 crore people</strong> drawn from <strong>6–7 districts</strong> of Uttar Pradesh and Madhya Pradesh.</p><p>We are a heart and multi-speciality hospital with highly experienced doctors, comprehensive health specialities and the medical expertise to handle simple and complex treatments, backed by fully equipped ICCU, ICU, MICU, SICU, NICU and dialysis units.</p><p>The hospital is led by <strong>Dr. Praveen Jain</strong>, Executive Director &amp; Chief Cardiologist (MD, DM, FRCP Edin, FACC USA), formerly Emeritus Professor of Cardiology at MLB Medical College, Jhansi.</p>',
        image: '/assets/images/team.jpg', image_small: '/assets/images/icu-care.jpg', badge_value: '2001', badge_label: 'serving since',
        checklist: [], primary_label: 'Talk to us', primary_url: WA_MORE } },
      { type: 'stats', label: 'Counters', settings: STATS },
      { type: 'why_choose', label: 'Our promise', settings: {
        eyebrow: 'Our promise', title: 'Exceptional healthcare focused on you', image_side: 'left',
        text: 'At Lifeline we are committed to exceptional healthcare with a focus on patient care and well-being.', items: WHY_ITEMS,
        images: [{ image: '/assets/images/patient-support.jpg' }] } },
      { type: 'facilities', label: 'Critical care units', settings: { bg: 'soft', eyebrow: 'Facilities', title: 'Critical care & support units', items: [
        { icon: 'bi-heart-pulse', title: 'ICCU', text: 'Intensive cardiac care unit for heart attack and post-procedure patients.' },
        { icon: 'bi-hospital', title: 'ICU / MICU', text: 'Medical intensive care with ventilators and continuous monitoring.' },
        { icon: 'bi-bandaid', title: 'SICU', text: 'Surgical ICU for safe recovery after major operations.' },
        { icon: 'bi-balloon-heart', title: 'NICU', text: 'Neonatal intensive care for newborns who need special attention.' },
        { icon: 'bi-droplet', title: 'Dialysis', text: 'Haemodialysis unit for acute and chronic kidney patients.' },
        { icon: 'bi-capsule', title: '24x7 Pharmacy & Lab', text: 'Medicines and diagnostic tests available round the clock.' }
      ] } },
      { type: 'gallery', label: 'Photo gallery', settings: { eyebrow: 'Gallery', title: 'Inside our hospital', lead: 'Tap any photo to enlarge.', limit: 24 } },
      { type: 'accreditation', label: 'Empanelment logos', settings: ACCREDITATION },
      { type: 'banner', label: 'Ayushman banner', settings: AYUSHMAN },
      { type: 'cta_band', label: 'Call to action', settings: { ...CTA_SPECIALIST, title: 'Visit us or message us any time', text: 'We are open 24x7. Ask about doctors, timings, costs or admissions on WhatsApp.' } }
    ]
  },
  {
    title: 'Departments', slug: 'departments',
    meta_title: 'Departments | Lifeline Superspeciality Hospital Jhansi',
    meta_description: '17 specialities with experienced consultants at Lifeline Hospital, Jhansi: cardiology, CTVS, neurology, gastroenterology, urology, orthopaedics and more.',
    sections: [
      { type: 'page_header', label: 'Page header', settings: { title: 'Our Departments', subtitle: '17 specialities with experienced consultants, all under one roof.', image: '/assets/images/operation-theatre.jpg' } },
      { type: 'departments_grid', label: 'All departments', settings: {
        bg: 'soft', eyebrow: 'Specialities', title: 'Find the right department', header_style: 'center',
        lead: 'Tap Enquire to message us on WhatsApp about a department, or book an appointment directly.', source: 'all', limit: 100 } },
      { type: 'about_intro', label: 'Heart Centre', settings: {
        eyebrow: 'Centre of excellence', title: 'Heart Centre', image_side: 'left', image: '/assets/images/cardiology.jpg', image_small: '', badge_value: '', badge_label: '',
        body_html: "<p>Lifeline's heart centre brings cardiology, interventional cardiology and cardiothoracic surgery together, so patients get diagnosis, procedures and surgery without moving between hospitals.</p>",
        checklist: ['Angiography, angioplasty & pacemaker', 'Open heart bypass & valve replacement surgery', '2D Echo, TMT & Holter monitoring', 'Dedicated ICCU with 24x7 cardiac cover'].map((text) => ({ text })),
        primary_label: 'Enquire about heart care', primary_url: 'whatsapp:Hello Lifeline Hospital, I would like to enquire about *Heart Centre / Cardiology*. Please share the details.',
        secondary_label: 'Cardiac emergency', secondary_url: 'tel:+919151555179' } },
      { type: 'cta_band', label: 'Call to action', settings: CTA_SPECIALIST }
    ]
  },
  {
    title: 'Services', slug: 'services',
    meta_title: 'Services | Lifeline Superspeciality Hospital Jhansi',
    meta_description: 'Cardiac, imaging, diagnostic and support services at Lifeline Hospital, Jhansi, available 24x7. Get details and cost estimates on WhatsApp.',
    sections: [
      { type: 'page_header', label: 'Page header', settings: { title: 'Our Services', subtitle: 'Diagnostics, procedures and support services available 24x7.', image: '/assets/images/cath-lab-procedure.jpg' } },
      { type: 'services_grid', label: 'Featured services', settings: {
        eyebrow: 'Featured', title: 'Cardiac & imaging services', header_style: 'center', lead: 'Get details, cost estimates and available slots on WhatsApp in minutes.',
        source: 'featured', limit: 12, style: 'feature', columns: 3 } },
      { type: 'services_grid', label: 'All other services', settings: {
        bg: 'soft', eyebrow: 'All services', title: 'Diagnostics, procedures & support', header_style: 'center', lead: '',
        source: 'others', limit: 100, style: 'compact', columns: 3 } },
      { type: 'action_cards', label: 'Ambulance & reports', settings: { items: [
        { icon: 'bi-truck-front', variant: 'accent', title: '24x7 Ambulance', text: 'Equipped ambulances for emergencies and inter-hospital transfers across Bundelkhand.', button_label: '+91 8765301018', button_url: 'tel:+918765301018' },
        { icon: 'bi-file-earmark-medical', variant: 'wa', title: 'Share your reports', text: 'Send your prescription or test reports on WhatsApp and we will tell you which specialist and tests you need.', button_label: 'Send reports', button_url: 'whatsapp:Hello Lifeline Hospital, I would like to share my reports for an opinion.' }
      ] } },
      { type: 'cta_band', label: 'Call to action', settings: { ...CTA_SPECIALIST, title: 'Not sure which test you need?', text: "Tell us your symptoms or doctor's advice on WhatsApp and our team will guide you." } }
    ]
  },
  {
    title: 'Our Doctors', slug: 'doctors',
    meta_title: 'Our Doctors | Lifeline Superspeciality Hospital Jhansi',
    meta_description: '36 experienced consultants at Lifeline Hospital, Jhansi across cardiology, cardiac surgery, neurology, paediatrics, orthopaedics and more.',
    sections: [
      { type: 'page_header', label: 'Page header', settings: { title: 'Our Doctors', subtitle: '36 experienced consultants across every major speciality.', image: '/assets/images/team.jpg' } },
      { type: 'doctors_grid', label: 'All doctors (with search)', settings: { bg: 'soft', title: '', source: 'all', limit: 100, columns: 4, show_filters: true } },
      { type: 'cta_band', label: 'Call to action', settings: CTA_SPECIALIST }
    ]
  },
  {
    title: 'Blog', slug: 'blog',
    meta_title: 'Health Blog | Lifeline Hospital Jhansi',
    meta_description: 'Health tips and guidance from the doctors at Lifeline Hospital, Jhansi, in English and Hindi.',
    sections: [
      { type: 'page_header', label: 'Page header', settings: { title: 'Health Blog', subtitle: 'Health tips and guidance from the doctors at Lifeline Hospital, in English and Hindi.', image: '/assets/images/patient-care.jpg' } },
      { type: 'blog_list', label: 'All articles (with filters)', settings: { title: '', limit: 50, show_filters: true, show_featured: true } },
      { type: 'cta_band', label: 'Call to action', settings: CTA_SPECIALIST }
    ]
  },
  {
    title: 'Contact', slug: 'contact',
    meta_title: 'Contact Lifeline Hospital Jhansi | Phone, WhatsApp & Address',
    meta_description: 'Contact Lifeline Superspeciality Hospital & Heart Centre, Kanpur Road, Jhansi. Reception +91 7309055947, Emergency +91 7860026571. Open 24x7.',
    sections: [
      { type: 'page_header', label: 'Page header', settings: { title: 'Contact Us', subtitle: "We're here for you 24x7, by phone, WhatsApp or in person.", image: '/assets/images/building.jpg' } },
      { type: 'contact_cards', label: 'Contact cards', settings: {} },
      { type: 'appointment_form', label: 'Appointment form & directory', settings: {
        anchor: 'appointment', eyebrow: 'Book an appointment', title: 'Send your request on WhatsApp',
        text: 'Fill in the details and tap the button. WhatsApp opens with your message ready to send, and our team will confirm your slot.',
        button_label: 'Send on WhatsApp', open_whatsapp: true, show_directory: true, directory_title: 'Department contacts',
        hours_title: 'Working hours', hours_text: 'Open 24 hours, 7 days a week, including holidays.' } },
      { type: 'map', label: 'Google map', settings: { query: 'Lifeline Superspeciality Hospital and Heart Centre, Kanpur Road, Jhansi', height: 420 } }
    ]
  },
  {
    title: 'Service detail (template)', slug: 'service-detail', kind: 'template',
    meta_title: '', meta_description: 'Layout used by every individual service page.',
    sections: [
      { type: 'service_detail', label: 'Service content & sidebar', settings: { show_why: true, show_faqs: true, show_doctors: true, show_sidebar: true } },
      { type: 'related_services', label: 'Related services', settings: { bg: 'soft', title: 'Related services', limit: 3 } },
      { type: 'cta_band', label: 'Call to action', settings: CTA_SPECIALIST }
    ]
  },
  {
    title: 'Blog post (template)', slug: 'blog-post', kind: 'template',
    meta_title: '', meta_description: 'Layout used by every blog article.',
    sections: [
      { type: 'post_detail', label: 'Article, comments & sidebar', settings: { show_toc: true, show_comments: true, show_author: true, show_sidebar: true } },
      { type: 'related_posts', label: 'You may also like', settings: { bg: 'soft', title: 'You may also like', limit: 3 } }
    ]
  }
];
