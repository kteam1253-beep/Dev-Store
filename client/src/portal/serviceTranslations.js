/*
 * Engleski tekst usluga. Redoslijed: ono što je upisano u dashboardu (labelEn, descriptionEn, servicesEn),
 * zatim ovaj rječnik za standardne usluge, a ako nema ni jednog ni drugog ostaje izvorni tekst.
 */
const DICTIONARY = {
  // Nazivi
  "Discord botovi": "Discord Bots",
  "Web Stranica": "Website",
  "Web stranice": "Websites",
  "Mobilna Aplikacija": "Mobile App",
  "Mobilne aplikacije": "Mobile Apps",
  "AI Automatizacija": "AI Automation",
  "Zatraži Ponudu": "Request a Quote",
  "Podrška": "Support",
  "Kontakt administracije": "Support conversation",

  // Opisi
  "Custom botovi, moderacija, ticketi, AI i API integracije": "Custom bots, moderation, tickets, AI and API integrations.",
  "Web stranice, landing stranice, e-commerce i SEO": "Websites, landing pages, e-commerce and SEO.",
  "Android, iOS, Flutter, UI/UX i API integracije": "Android, iOS, Flutter, UI/UX and API integrations.",
  "AI chatbotovi, OpenAI integracije i automatizacija": "AI chatbots, OpenAI integrations and automation.",
  "Desktop aplikacije, CRM, ERP, alati i baze podataka": "Desktop apps, CRM, ERP, tools and databases.",
  "Procjena projekta, cijene, suradnja i konzultacije": "Project estimates, pricing, collaboration and consulting.",
  "Tehnička podrška, bugovi, pitanja i pomoć": "Technical support, bugs, questions and help.",

  // Stavke
  "Custom Discord botovi": "Custom Discord bots",
  "Moderacijski sustavi": "Moderation systems",
  "Ticket sustavi": "Ticket systems",
  "Economy i Level sustavi": "Economy and level systems",
  "Verification sustavi": "Verification systems",
  "AI botovi": "AI bots",
  "API integracije": "API integrations",
  "Poslovne web stranice": "Business websites",
  "Landing stranice": "Landing pages",
  "Portfolio stranice": "Portfolio websites",
  "E-commerce trgovine": "E-commerce stores",
  "Web aplikacije": "Web apps",
  "SEO optimizacija": "SEO optimization",
  "Android aplikacije": "Android apps",
  "iOS aplikacije": "iOS apps",
  "Flutter razvoj": "Flutter development",
  "UI/UX dizajn": "UI/UX design",
  "AI Chatbotovi": "AI chatbots",
  "OpenAI integracije": "OpenAI integrations",
  "Automatizacija poslovanja": "Business automation",
  "AI asistenti": "AI assistants",
  "Desktop aplikacije": "Desktop apps",
  "CRM sustavi": "CRM systems",
  "ERP sustavi": "ERP systems",
  "Poslovni alati": "Business tools",
  "Automatizacije": "Automations",
  "Baze podataka": "Databases",
  "Procjena projekta": "Project estimate",
  "Informacije o cijenama": "Pricing information",
  "Dogovor suradnje": "Collaboration agreement",
  "Konzultacije": "Consulting",
  "Prijava bugova": "Bug reports",
  "Opća pitanja": "General questions",
  "Pomoć korisnicima": "Customer help",

  // Uvodne poruke koje bot šalje u razgovor
  "Novi razgovor s administracijom": "New conversation with the team",
  "Opiši svoj zahtjev što detaljnije kako bi ti tim mogao pomoći": "Describe your request in as much detail as you can so the team can help.",
  "Hvala na otvaranju ticketa. Opišite zahtjev što detaljnije: cilj projekta, rok, budžet ako postoji i sve relevantne linkove ili privitke": "Thanks for opening a ticket. Describe your request in as much detail as you can: project goal, deadline, budget if you have one, and any relevant links or attachments."
};

// Velika slova, kvačice i točka na kraju ne smiju spriječiti prepoznavanje ("Zatrazi Ponudu" = "Zatraži ponudu").
const normalize = (value) => value
  .toLowerCase()
  .replaceAll("đ", "d")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/\s+/g, " ")
  .trim()
  .replace(/\.+$/, "");

const lookup = new Map(Object.entries(DICTIONARY).map(([source, english]) => [normalize(source), english]));

export const translateToEnglish = (value) => (value ? lookup.get(normalize(value)) || value : value);

const translateService = (service) => {
  const items = service.services?.filter(Boolean) || [];
  const itemsEn = service.servicesEn?.filter(Boolean) || [];
  return {
    ...service,
    sourceLabel: service.label,
    label: service.labelEn || translateToEnglish(service.label),
    description: service.descriptionEn || translateToEnglish(service.description),
    services: itemsEn.length ? itemsEn : items.map(translateToEnglish)
  };
};

/** Usluge i naslovi razgovora na odabranom jeziku; izvorni podaci ostaju netaknuti. */
export const localizePortal = (data, language) => {
  if (!data) return data;
  const english = language === "en";
  const services = data.services.map((service) => (english ? translateService(service) : { ...service, sourceLabel: service.label }));
  const titles = new Map(services.map((service) => [service.sourceLabel, service.label]));
  return {
    ...data,
    services,
    tickets: data.tickets.map((ticket) => ({
      ...ticket,
      title: titles.get(ticket.subject) || (english ? translateToEnglish(ticket.subject) : ticket.subject)
    }))
  };
};

/** Naslov ili tekst poruke koju je poslao bot. Naslov može početi emojijem usluge. */
export const localizeSystemText = (value, language, services = []) => {
  if (language !== "en" || !value) return value;
  const service = services.find((item) => value === item.sourceLabel || value.endsWith(` ${item.sourceLabel}`));
  if (service) return value.slice(0, value.length - service.sourceLabel.length) + service.label;
  return translateToEnglish(value);
};
