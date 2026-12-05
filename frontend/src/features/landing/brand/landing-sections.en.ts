import { AUDIENCE_CARDS, HERO_ACCORDION, type AudienceCardContent, type HeroAccordionContent, type HeroPanel } from "./landing-sections";

/** English text for the landing hero and audience cards; layout, images and links stay those of the Arabic defaults. */
type PanelText = Pick<HeroPanel, "title" | "headline" | "body"> & { cta: string; alt: string };

const PANELS: Record<string, PanelText> = {
  marketplace: { title: "Product market", headline: "Everything you need to finish your space", body: "Materials and decor from trusted sellers, with clear prices in Egyptian pounds.", cta: "Shop products", alt: "A fully finished living room" },
  directory: { title: "Company directory", headline: "Trusted showrooms and companies in one place", body: "Find showrooms, manufacturers and suppliers and compare them before you get in touch.", cta: "Browse the directory", alt: "A materials and decor showroom" },
  professionals: { title: "Professionals", headline: "Designers, engineers, contractors and craftsmen", body: "Meet experienced people, see their previous work and contact them directly.", cta: "Meet the professionals", alt: "A designer reviewing project plans" },
  tools: { title: "Smart tools", headline: "Search, compare and request quotes", body: "Compare products and prices and ask for tailored offers with no middleman.", cta: "Discover the tools", alt: "The platform on a laptop and a phone" },
  join: { title: "Join Aladdin", headline: "Create your account and start your project", body: "Register as an individual, company or professional in minutes and choose the page that suits you.", cta: "Start now", alt: "A team starting a finishing project" },
};

export const HERO_ACCORDION_EN: HeroAccordionContent = {
  ...HERO_ACCORDION,
  label: "Aladdin platform sections",
  pause: "Pause autoplay",
  play: "Start autoplay",
  panels: HERO_ACCORDION.panels.map((panel) => {
    const text = PANELS[panel.id]!;
    return { ...panel, title: text.title, headline: text.headline, body: text.body, cta: { ...panel.cta, label: text.cta }, image: { ...panel.image, alt: text.alt } };
  }),
};

const CARDS: Record<AudienceCardContent["slug"], Pick<AudienceCardContent, "title" | "body">> = {
  individuals: { title: "Individuals and project owners", body: "Discover products, find ideas and reach companies and professionals to carry out your project." },
  companies: { title: "Companies", body: "Manufacturers and importers: show your product lines to the whole finishing market and grow your distribution." },
  showrooms: { title: "Showrooms and suppliers", body: "Show your products and services to customers, receive orders and widen your reach." },
  "designers-engineers": { title: "Designers and engineers", body: "Find the latest materials and products and work with trusted suppliers." },
  professionals: { title: "Technicians and contractors", body: "Discover work and new projects and talk directly to customers and companies." },
};

export const AUDIENCE_CARDS_EN: AudienceCardContent[] = AUDIENCE_CARDS.map((card) => ({ ...card, ...CARDS[card.slug] }));
