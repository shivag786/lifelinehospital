import * as M from './marketing.jsx';
import * as L from './listings.jsx';
import * as C from './contact.jsx';
import * as D from './detail.jsx';
import { SocialFeed } from './social.jsx';

/** Section type (as stored in page_sections.type) -> React component. */
export const SECTION_COMPONENTS = {
  hero_carousel: M.HeroCarousel,
  page_header: M.PageHeader,
  quick_actions: M.QuickActions,
  about_intro: M.AboutIntro,
  stats: M.Stats,
  why_choose: M.WhyChoose,
  banner: M.Banner,
  accreditation: M.Accreditation,
  insurance_logos: M.InsuranceLogos,
  cta_band: M.CtaBand,
  facilities: M.Facilities,
  action_cards: M.ActionCards,
  rich_text: M.RichText,
  video: M.Video,
  map: M.MapSection,
  social_feed: SocialFeed,
  departments_grid: L.DepartmentsGrid,
  services_grid: L.ServicesGrid,
  doctors_grid: L.DoctorsGrid,
  blog_list: L.BlogList,
  testimonials: L.Testimonials,
  faq: L.Faq,
  gallery: L.Gallery,
  contact_cards: C.ContactCards,
  appointment_form: C.AppointmentForm,
  service_detail: D.ServiceDetail,
  related_services: D.RelatedServices,
  post_detail: D.PostDetail,
  related_posts: D.RelatedPosts
};

// Sections that are not plain white ".section" blocks; a boxed card after them needs top spacing.
const NOT_PLAIN = new Set(['hero_carousel', 'page_header', 'stats', 'accreditation', 'insurance_logos', 'quick_actions', 'map', 'post_detail']);

/** Renders a page's sections in the order the admin arranged them. */
export function Sections({ sections, page, ctx = {} }) {
  return sections.map((sec, i) => {
    const Comp = SECTION_COMPONENTS[sec.type];
    if (!Comp) return null;
    const prev = sections[i - 1];
    const prevPlainWhite = prev && prev.settings?.bg !== 'soft' && !NOT_PLAIN.has(prev.type);
    return (
      <Comp key={sec.id} section={sec} s={sec.settings || {}} data={sec.data} page={page} ctx={ctx}
        boxedTop={prevPlainWhite ? 'pt-0' : 'pt-5'} />
    );
  });
}
