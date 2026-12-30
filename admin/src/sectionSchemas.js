/*
 * Section library for the page builder. Each entry describes what an admin can configure.
 * The public site renders the same `type` with a matching React component (client/src/sections).
 */
const BG = { key: 'bg', label: 'Background', type: 'select', col: 'col-md-6', options: [{ value: 'white', label: 'White' }, { value: 'soft', label: 'Soft tint' }], placeholder: false, noEmpty: true };
const ANCHOR = { key: 'anchor', label: 'Anchor ID (optional)', col: 'col-md-6', placeholder: 'e.g. appointment', help: 'Lets you link to this section with /page#anchor' };
const LOOK = [{ type: 'heading', label: 'Appearance' }, BG, ANCHOR];
const HEAD = [
  { key: 'eyebrow', label: 'Small heading', col: 'col-md-5', placeholder: 'e.g. Our departments' },
  { key: 'title', label: 'Title', col: 'col-md-7' },
  { key: 'lead', label: 'Intro text', type: 'textarea', rows: 2 }
];
const HEAD_STYLE = { key: 'header_style', label: 'Heading layout', type: 'select', col: 'col-md-6', noEmpty: true, options: [{ value: 'split', label: 'Left, button on the right' }, { value: 'center', label: 'Centered, button below' }] };
const BUTTON = [
  { key: 'button_label', label: 'Button label', col: 'col-md-5', help: 'Use {count} to show the total, e.g. "All {count} doctors"' },
  { key: 'button_url', label: 'Button link', type: 'link', col: 'col-md-7' }
];
const TWO_BUTTONS = [
  { type: 'heading', label: 'Buttons' },
  { key: 'primary_label', label: 'Primary button', col: 'col-md-5' }, { key: 'primary_url', label: 'Primary link', type: 'link', col: 'col-md-7' },
  { key: 'secondary_label', label: 'Secondary button', col: 'col-md-5' }, { key: 'secondary_url', label: 'Secondary link', type: 'link', col: 'col-md-7' }
];
const LIMIT = (d) => ({ key: 'limit', label: 'How many to show', type: 'number', col: 'col-md-4', min: 1, max: 100, default: d });
const SIDE = (def) => ({ key: 'image_side', label: 'Image position', type: 'select', col: 'col-md-6', noEmpty: true, default: def, options: [{ value: 'left', label: 'Image on the left' }, { value: 'right', label: 'Image on the right' }] });

export const CATEGORIES = [
  { key: 'hero', label: 'Headers & heroes' },
  { key: 'content', label: 'Content blocks' },
  { key: 'hospital', label: 'Hospital data (live from database)' },
  { key: 'engage', label: 'Conversion & contact' },
  { key: 'template', label: 'Template blocks' }
];

export const SECTION_TYPES = {
  hero_carousel: {
    name: 'Hero slider', icon: 'bi-collection-play', tone: 'tone-teal', category: 'hero',
    description: 'Full-width image slider with headline and buttons.',
    defaults: { interval: 6500, slides: [{ image: '/assets/images/hospital-building.jpg', badge: 'Since 2001', title: 'Your headline here', highlight: '', subtitle: '', primary_label: 'Book on WhatsApp', primary_url: 'whatsapp:Hello Lifeline Hospital, I would like to book an appointment.' }] },
    fields: [
      { key: 'slides', label: 'Slides', type: 'repeater', itemName: 'slide', thumbKey: 'image', max: 8, fields: [
        { key: 'image', label: 'Background image', type: 'image', required: true },
        { key: 'logo', label: 'Logo above the text (optional)', type: 'image' }, { key: 'logo_alt', label: 'Logo name', placeholder: 'e.g. NABH accredited' },
        { key: 'badge', label: 'Badge text', col: 'col-md-6' }, { key: 'highlight', label: 'Highlight word', col: 'col-md-6', help: 'Shown in red inside the title' },
        { key: 'title', label: 'Title' }, { key: 'subtitle', label: 'Subtitle', type: 'textarea', rows: 2 },
        { key: 'points', label: 'Key facts (optional)', type: 'textarea', rows: 3, help: 'One per line, shown with a tick' },
        { key: 'video_url', label: 'Video (optional)', col: 'col-md-6', help: 'YouTube link or .mp4 address. Adds a play button to the slide.' }, { key: 'video_label', label: 'Play button text', col: 'col-md-6', placeholder: 'Watch video' },
        ...TWO_BUTTONS.slice(1)
      ] },
      { key: 'interval', label: 'Slide duration (ms)', type: 'number', col: 'col-md-4', min: 2000, max: 20000 }
    ]
  },
  page_header: {
    name: 'Page header', icon: 'bi-window-desktop', tone: 'tone-slate', category: 'hero',
    description: 'Title banner with background image and breadcrumbs.',
    defaults: { title: '', subtitle: '', image: '/assets/images/hospital-building.jpg' },
    fields: [{ key: 'title', label: 'Title', help: 'Leave empty to use the page title' }, { key: 'subtitle', label: 'Subtitle', type: 'textarea', rows: 2 }, { key: 'image', label: 'Background image', type: 'image' }]
  },
  quick_actions: {
    name: 'Quick action cards', icon: 'bi-lightning-charge', tone: 'tone-amber', category: 'hero',
    description: 'Row of 4 cards overlapping the hero (appointment, emergency…).',
    defaults: { items: [{ icon: 'bi-whatsapp', variant: 'wa', title: 'Book an appointment', text: '', link_label: 'Message on WhatsApp', link_url: 'whatsapp:Hello Lifeline Hospital' }] },
    fields: [{ key: 'items', label: 'Cards', type: 'repeater', itemName: 'card', thumbKey: 'icon', max: 4, fields: [
      { key: 'icon', label: 'Icon', type: 'icon', col: 'col-md-7' },
      { key: 'variant', label: 'Colour', type: 'select', col: 'col-md-5', options: [{ value: '', label: 'Brand teal' }, { value: 'wa', label: 'WhatsApp green' }, { value: 'accent', label: 'Emergency red' }], noEmpty: true },
      { key: 'title', label: 'Title' }, { key: 'text', label: 'Text', type: 'textarea', rows: 2 },
      { key: 'link_label', label: 'Link label', col: 'col-md-5' }, { key: 'link_url', label: 'Link', type: 'link', col: 'col-md-7' }
    ] }]
  },
  about_intro: {
    name: 'Image + text', icon: 'bi-layout-split', tone: 'tone-teal', category: 'content',
    description: 'Story block with image collage, checklist and buttons.',
    defaults: { eyebrow: 'Who we are', title: 'Section title', body_html: '<p>Write something about the hospital.</p>', image: '/assets/images/hospital-building.jpg', image_side: 'left', checklist: [] },
    fields: [
      ...HEAD.slice(0, 2), { key: 'body_html', label: 'Text', type: 'html' },
      { key: 'checklist', label: 'Checklist', type: 'repeater', itemName: 'point', itemLabel: 'text', fields: [{ key: 'text', label: 'Point' }] },
      { type: 'heading', label: 'Images' },
      { key: 'image', label: 'Main image', type: 'image', col: 'col-md-6' }, { key: 'image_small', label: 'Small overlapping image', type: 'image', col: 'col-md-6' },
      { key: 'badge_value', label: 'Badge value', col: 'col-md-4', placeholder: '25+' }, { key: 'badge_label', label: 'Badge label', col: 'col-md-4', placeholder: 'years of care' }, { ...SIDE('left'), col: 'col-md-4' },
      ...TWO_BUTTONS, ...LOOK
    ]
  },
  stats: {
    name: 'Counters', icon: 'bi-123', tone: 'tone-blue', category: 'content',
    description: 'Dark band with animated numbers.',
    defaults: { items: [{ value: '100', suffix: '+', label: 'Hospital beds', animate: true }] },
    fields: [{ key: 'items', label: 'Counters', type: 'repeater', itemName: 'counter', itemLabel: 'label', max: 6, fields: [
      { key: 'value', label: 'Number', col: 'col-md-4' }, { key: 'suffix', label: 'Suffix', col: 'col-md-3', placeholder: '+' }, { key: 'label', label: 'Label', col: 'col-md-5' },
      { key: 'animate', label: 'Count up animation', type: 'toggle', help: 'Turn off for years like 2001' }
    ] }]
  },
  why_choose: {
    name: 'Why choose us', icon: 'bi-patch-check', tone: 'tone-violet', category: 'content',
    description: 'Reasons list with icons and 1 or 3 photos.',
    defaults: { eyebrow: 'Why choose us', title: 'Your health is our priority', items: [{ icon: 'bi-people', title: 'Dedicated team', text: '' }], images: [{ image: '/assets/images/operation-theatre.jpg' }], image_side: 'right' },
    fields: [
      ...HEAD.slice(0, 2), { key: 'text', label: 'Text', type: 'textarea', rows: 2 },
      { key: 'items', label: 'Reasons', type: 'repeater', itemName: 'reason', thumbKey: 'icon', fields: [{ key: 'icon', label: 'Icon', type: 'icon', allowImage: true }, { key: 'title', label: 'Title' }, { key: 'text', label: 'Text', type: 'textarea', rows: 2 }] },
      { key: 'images', label: 'Photos (1 or 3)', type: 'repeater', itemName: 'photo', thumbKey: 'image', itemLabel: 'image', max: 3, fields: [{ key: 'image', label: 'Image', type: 'image' }] },
      SIDE('right'), ...LOOK
    ]
  },
  facilities: {
    name: 'Feature cards', icon: 'bi-grid-3x2-gap', tone: 'tone-teal', category: 'content',
    description: 'Grid of icon cards (facilities, units, highlights).',
    defaults: { eyebrow: 'Facilities', title: 'Critical care & support units', items: [{ icon: 'bi-heart-pulse', title: 'ICCU', text: '' }] },
    fields: [...HEAD, { key: 'items', label: 'Cards', type: 'repeater', itemName: 'card', thumbKey: 'icon', fields: [{ key: 'icon', label: 'Icon', type: 'icon', allowImage: true }, { key: 'title', label: 'Title' }, { key: 'text', label: 'Text', type: 'textarea', rows: 2 }] }, ...LOOK]
  },
  rich_text: {
    name: 'Rich text', icon: 'bi-text-paragraph', tone: 'tone-slate', category: 'content',
    description: 'Free-form formatted text, lists and images.',
    defaults: { title: '', body_html: '<p>Start writing…</p>', narrow: true },
    fields: [...HEAD.slice(0, 2), { key: 'body_html', label: 'Content', type: 'html', tall: true }, { key: 'narrow', label: 'Narrow reading width', type: 'toggle', default: true }, ...LOOK]
  },
  video: {
    name: 'Video', icon: 'bi-youtube', tone: 'tone-rose', category: 'content',
    description: 'Embedded YouTube video.',
    defaults: { title: 'Take a tour', url: '' },
    fields: [...HEAD, { key: 'url', label: 'YouTube link', placeholder: 'https://www.youtube.com/watch?v=…' }, ...LOOK]
  },
  accreditation: {
    name: 'Logos strip', icon: 'bi-award', tone: 'tone-amber', category: 'content',
    description: 'Accreditation / empanelment logos.',
    defaults: { eyebrow: 'Empanelment', title: 'Quality you can trust', items: [] },
    fields: [...HEAD.slice(0, 2), { key: 'items', label: 'Logos', type: 'repeater', itemName: 'logo', itemLabel: 'label', thumbKey: 'image', fields: [
      { key: 'image', label: 'Logo image', type: 'image', help: 'Or leave empty and choose an icon' }, { key: 'icon', label: 'Icon', type: 'icon' },
      { key: 'label', label: 'Label / alt text', type: 'textarea', rows: 2 }
    ] }]
  },
  insurance_logos: {
    name: 'Insurance / TPA logos', icon: 'bi-shield-check', tone: 'tone-rose', category: 'content',
    description: 'Cashless insurance and TPA partner logos on a maroon panel.',
    defaults: { title: 'Cashless treatment available under health insurance', phone_label: 'For cashless facility, contact:', phone: '+91-75189-10666', items: [] },
    fields: [{ key: 'title', label: 'Title' }, { key: 'lead', label: 'Intro text', type: 'textarea', rows: 2 },
      { key: 'items', label: 'Logos', type: 'repeater', itemName: 'logo', itemLabel: 'label', thumbKey: 'image', fields: [
        { key: 'image', label: 'Logo image', type: 'image', required: true }, { key: 'label', label: 'Company name' }
      ] },
      { key: 'phone_label', label: 'Text before the phone number', col: 'col-md-7' }, { key: 'phone', label: 'Phone number', col: 'col-md-5' }, ANCHOR]
  },
  departments_grid: {
    name: 'Departments', icon: 'bi-diagram-3', tone: 'tone-teal', category: 'hospital',
    description: 'Department cards, in the order set under Departments.',
    defaults: { eyebrow: 'Our departments', title: 'Specialist care under one roof', source: 'home', limit: 8, header_style: 'split', bg: 'soft' },
    fields: [...HEAD, { key: 'source', label: 'Which departments', type: 'select', col: 'col-md-8', noEmpty: true, options: [{ value: 'home', label: 'Only those marked "Show on home"' }, { value: 'all', label: 'All active departments' }] }, LIMIT(8), HEAD_STYLE, ...BUTTON, ...LOOK]
  },
  services_grid: {
    name: 'Services', icon: 'bi-clipboard2-pulse', tone: 'tone-blue', category: 'hospital',
    description: 'Service cards with image or icon style.',
    defaults: { eyebrow: 'Services', title: 'Our services', source: 'featured', style: 'feature', columns: 3, limit: 6, header_style: 'center' },
    fields: [...HEAD,
      { key: 'source', label: 'Which services', type: 'select', col: 'col-md-6', noEmpty: true, options: [
        { value: 'home', label: 'Marked "Show on home"' }, { value: 'featured', label: 'Featured services' }, { value: 'others', label: 'Non-featured services' },
        { value: 'all', label: 'All services' }, { value: 'category', label: 'One category' }] },
      { key: 'category', label: 'Category', col: 'col-md-6', showIf: (v) => v.source === 'category', placeholder: 'Heart Care' },
      LIMIT(6),
      { key: 'style', label: 'Card style', type: 'select', col: 'col-md-4', noEmpty: true, options: [{ value: 'feature', label: 'Image cards' }, { value: 'compact', label: 'Icon cards' }] },
      { key: 'columns', label: 'Columns', type: 'select', col: 'col-md-4', noEmpty: true, options: [{ value: '3', label: '3 per row' }, { value: '4', label: '4 per row' }], showIf: (v) => v.style !== 'compact' },
      HEAD_STYLE, ...BUTTON, ...LOOK]
  },
  doctors_grid: {
    name: 'Doctors', icon: 'bi-person-badge', tone: 'tone-violet', category: 'hospital',
    description: 'Doctor cards with optional search & speciality filter.',
    defaults: { eyebrow: 'Our specialists', title: 'Meet our senior doctors', source: 'featured', limit: 4, columns: 4 },
    fields: [...HEAD, { key: 'source', label: 'Which doctors', type: 'select', col: 'col-md-8', noEmpty: true, options: [{ value: 'featured', label: 'Featured doctors' }, { value: 'all', label: 'All active doctors' }] }, LIMIT(4),
      { key: 'columns', label: 'Columns', type: 'select', col: 'col-md-6', noEmpty: true, options: [{ value: '4', label: '4 per row' }, { value: '3', label: '3 per row' }] },
      { key: 'show_filters', label: 'Show search & speciality filter', type: 'toggle' }, ...BUTTON, ...LOOK]
  },
  blog_list: {
    name: 'Blog articles', icon: 'bi-journal-richtext', tone: 'tone-rose', category: 'hospital',
    description: 'Latest published articles, optional featured post & filters.',
    defaults: { eyebrow: 'Health blog', title: 'Tips from our doctors', limit: 3 },
    fields: [...HEAD, LIMIT(3), { key: 'show_featured', label: 'Highlight the featured article', type: 'toggle' }, { key: 'show_filters', label: 'Show search & category filter', type: 'toggle' }, ...BUTTON, ...LOOK]
  },
  testimonials: {
    name: 'Testimonials', icon: 'bi-chat-quote', tone: 'tone-amber', category: 'hospital',
    description: 'Patient reviews carousel.',
    defaults: { eyebrow: 'Testimonials', title: 'What our patients say', limit: 6, interval: 7000 },
    fields: [...HEAD.slice(0, 2), LIMIT(6), { key: 'interval', label: 'Slide duration (ms)', type: 'number', col: 'col-md-4' }, ...LOOK]
  },
  faq: {
    name: 'FAQ', icon: 'bi-question-circle', tone: 'tone-blue', category: 'hospital',
    description: 'Accordion of questions from the FAQ manager.',
    defaults: { eyebrow: 'FAQ', title: 'Frequently asked questions', group: 'general', limit: 10 },
    fields: [...HEAD.slice(0, 2), { key: 'text', label: 'Text', type: 'textarea', rows: 2 }, ...BUTTON, { key: 'image', label: 'Side image', type: 'image' },
      { key: 'group', label: 'FAQ group', col: 'col-md-8', help: 'Matches the "Group" field of FAQs' }, LIMIT(10), ...LOOK]
  },
  gallery: {
    name: 'Photo gallery', icon: 'bi-images', tone: 'tone-teal', category: 'hospital',
    description: 'Photos from the gallery manager with lightbox.',
    defaults: { eyebrow: 'Gallery', title: 'Inside our hospital', limit: 12 },
    fields: [...HEAD, LIMIT(12), ...LOOK]
  },
  banner: {
    name: 'Promo banner', icon: 'bi-megaphone', tone: 'tone-amber', category: 'engage',
    description: 'Boxed banner with image (e.g. Ayushman card).',
    defaults: { eyebrow: 'Ayushman Card accepted', title: 'Cashless treatment', text: '', image: '/assets/images/ayushman-card.jpg' },
    fields: [...HEAD.slice(0, 2), { key: 'text', label: 'Text', type: 'textarea', rows: 3 }, { key: 'image', label: 'Image', type: 'image' }, ...TWO_BUTTONS]
  },
  cta_band: {
    name: 'Call to action', icon: 'bi-cursor', tone: 'tone-rose', category: 'engage',
    description: 'Coloured band with WhatsApp and phone buttons.',
    defaults: { title: 'Need help choosing the right specialist?', text: '', primary_label: 'Chat on WhatsApp', primary_url: 'whatsapp:Hello Lifeline Hospital, I need help choosing the right specialist.' },
    fields: [{ key: 'title', label: 'Title' }, { key: 'text', label: 'Text', type: 'textarea', rows: 2 }, ...TWO_BUTTONS]
  },
  action_cards: {
    name: 'Action cards', icon: 'bi-window-stack', tone: 'tone-blue', category: 'engage',
    description: '2–3 cards each with a call or WhatsApp button.',
    defaults: { items: [{ icon: 'bi-truck-front', variant: 'accent', title: '24x7 Ambulance', text: '', button_label: 'Call now', button_url: 'tel:+918765301018' }] },
    fields: [...HEAD, { key: 'items', label: 'Cards', type: 'repeater', itemName: 'card', thumbKey: 'icon', max: 3, fields: [
      { key: 'icon', label: 'Icon', type: 'icon', col: 'col-md-7' },
      { key: 'variant', label: 'Colour', type: 'select', col: 'col-md-5', noEmpty: true, options: [{ value: 'primary', label: 'Brand teal' }, { value: 'wa', label: 'WhatsApp green' }, { value: 'accent', label: 'Emergency red' }] },
      { key: 'title', label: 'Title' }, { key: 'text', label: 'Text', type: 'textarea', rows: 2 },
      { key: 'button_label', label: 'Button', col: 'col-md-5' }, { key: 'button_url', label: 'Button link', type: 'link', col: 'col-md-7' }
    ] }, ...LOOK]
  },
  contact_cards: {
    name: 'Contact cards', icon: 'bi-person-lines-fill', tone: 'tone-slate', category: 'engage',
    description: 'Address, phone, WhatsApp & email from Site settings.',
    defaults: {}, fields: [{ type: 'heading', label: 'Content comes from Settings → Contact details' }, ...LOOK]
  },
  appointment_form: {
    name: 'Appointment form', icon: 'bi-calendar2-plus', tone: 'tone-teal', category: 'engage',
    description: 'Booking form saved to Appointments, plus phone directory.',
    defaults: { anchor: 'appointment', eyebrow: 'Book an appointment', title: 'Send your request', button_label: 'Send on WhatsApp', open_whatsapp: true, show_directory: true, directory_title: 'Department contacts' },
    fields: [...HEAD.slice(0, 2), { key: 'text', label: 'Text', type: 'textarea', rows: 2 }, { key: 'button_label', label: 'Button label', col: 'col-md-6' },
      { key: 'open_whatsapp', label: 'Also open WhatsApp with the details', type: 'toggle', default: true, help: 'Requests are always saved in Appointments' },
      { key: 'show_directory', label: 'Show phone directory beside the form', type: 'toggle', default: true },
      { key: 'directory_title', label: 'Directory title', col: 'col-md-6', showIf: (v) => v.show_directory !== false },
      { key: 'hours_title', label: 'Hours box title', col: 'col-md-6' }, { key: 'hours_text', label: 'Hours box text', col: 'col-md-6' }, ...LOOK]
  },
  map: {
    name: 'Google map', icon: 'bi-geo-alt', tone: 'tone-rose', category: 'engage',
    description: 'Embedded map of the hospital.',
    defaults: { query: 'Lifeline Superspeciality Hospital, Kanpur Road, Jhansi', height: 420 },
    fields: [{ key: 'eyebrow', label: 'Small heading', col: 'col-md-5' }, { key: 'title', label: 'Title', col: 'col-md-7' }, { key: 'query', label: 'Place to show', help: 'Name or address as you would type it in Google Maps' }, { key: 'height', label: 'Height (px)', type: 'number', col: 'col-md-4' }]
  },
  social_feed: {
    name: 'Facebook & Instagram feed', icon: 'bi-instagram', tone: 'tone-rose', category: 'engage',
    description: 'Live Facebook page timeline and latest Instagram posts.',
    defaults: { eyebrow: 'Stay connected', title: 'Follow Lifeline on social media', lead: 'Health tips, hospital news and camps, updated as we post them.',
      show_facebook: true, show_instagram: true, facebook_height: 600, instagram_limit: 9, instagram_columns: '3' },
    fields: [...HEAD,
      { type: 'heading', label: 'Feeds', help: 'Page links come from Settings → Social media. Instagram posts need Settings → Instagram feed (otherwise a "Follow us" card is shown).' },
      { key: 'show_facebook', label: 'Show Facebook page', type: 'toggle', default: true },
      { key: 'facebook_height', label: 'Facebook box height (px)', type: 'number', col: 'col-md-6', min: 300, max: 1200, showIf: (v) => v.show_facebook !== false },
      { key: 'show_instagram', label: 'Show Instagram posts', type: 'toggle', default: true },
      { key: 'instagram_limit', label: 'Instagram posts to show', type: 'number', col: 'col-md-6', min: 3, max: 24, showIf: (v) => v.show_instagram !== false },
      { key: 'instagram_columns', label: 'Instagram columns', type: 'select', col: 'col-md-6', noEmpty: true, options: [{ value: '3', label: '3 per row' }, { value: '4', label: '4 per row' }], showIf: (v) => v.show_instagram !== false },
      ...LOOK]
  },
  service_detail: {
    name: 'Service content', icon: 'bi-file-medical', tone: 'tone-blue', category: 'template', templateOnly: 'service-detail',
    description: 'Header, about, steps, FAQs, doctors and sidebar of a service.',
    defaults: { show_why: true, show_faqs: true, show_doctors: true, show_sidebar: true },
    fields: [{ type: 'heading', label: 'Content comes from each service', help: 'Choose which parts are shown on every service page.' },
      { key: 'show_why', label: 'Show "Why choose Lifeline"', type: 'toggle', default: true }, { key: 'show_faqs', label: 'Show FAQs', type: 'toggle', default: true },
      { key: 'show_doctors', label: 'Show specialists', type: 'toggle', default: true }, { key: 'show_sidebar', label: 'Show enquiry sidebar', type: 'toggle', default: true }]
  },
  related_services: {
    name: 'Related services', icon: 'bi-link-45deg', tone: 'tone-slate', category: 'template', templateOnly: 'service-detail',
    description: 'Other services from the same category.',
    defaults: { title: 'Related services', limit: 3, bg: 'soft' }, fields: [{ key: 'title', label: 'Title', col: 'col-md-8' }, LIMIT(3), ...LOOK]
  },
  post_detail: {
    name: 'Article content', icon: 'bi-file-text', tone: 'tone-rose', category: 'template', templateOnly: 'blog-post',
    description: 'Article body, likes, sharing, comments and sidebar.',
    defaults: { show_toc: true, show_comments: true, show_author: true, show_sidebar: true },
    fields: [{ type: 'heading', label: 'Content comes from each blog post' },
      { key: 'show_toc', label: 'Show "In this article" contents', type: 'toggle', default: true }, { key: 'show_comments', label: 'Allow comments', type: 'toggle', default: true },
      { key: 'show_author', label: 'Show author box', type: 'toggle', default: true }, { key: 'show_sidebar', label: 'Show sidebar', type: 'toggle', default: true }]
  },
  related_posts: {
    name: 'Related articles', icon: 'bi-journals', tone: 'tone-slate', category: 'template', templateOnly: 'blog-post',
    description: 'More articles, same category first.',
    defaults: { title: 'You may also like', limit: 3, bg: 'soft' }, fields: [{ key: 'title', label: 'Title', col: 'col-md-8' }, LIMIT(3), ...LOOK]
  }
};

/** Short one-line summary of a section's settings for the builder list. */
export function sectionSummary(type, s = {}) {
  switch (type) {
    case 'hero_carousel': return `${s.slides?.length || 0} slide(s) · ${s.slides?.[0]?.title || ''}`;
    case 'quick_actions': case 'facilities': case 'action_cards': case 'stats': return `${s.items?.length || 0} item(s)${s.title ? ` · ${s.title}` : ''}`;
    case 'departments_grid': return `${s.source === 'all' ? 'All' : 'Home'} departments · up to ${s.limit || '∞'}`;
    case 'services_grid': return `${s.source || 'featured'} services · ${s.style === 'compact' ? 'icon' : 'image'} cards · up to ${s.limit}`;
    case 'doctors_grid': return `${s.source === 'all' ? 'All' : 'Featured'} doctors${s.show_filters ? ' · with search' : ''}`;
    case 'blog_list': return `${s.limit} latest article(s)${s.show_filters ? ' · with filters' : ''}`;
    case 'social_feed': return [s.show_facebook !== false && 'Facebook', s.show_instagram !== false && `Instagram (${s.instagram_limit || 9})`].filter(Boolean).join(' + ') || 'Nothing shown';
    default: return s.title || s.eyebrow || s.query || '';
  }
}
