const $ = (sel) => document.querySelector(sel);
const all = (sel) => Array.from(document.querySelectorAll(sel));
const frame = $('.frame'),
  modal = $('.dialog');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
// Rows are departures, columns arrivals. Durations in milliseconds.
const timing = [[0, 1060, 1300], [1120, 0, 1280], [1500, 1140, 0]];
const peaks = { portrait: 1.52, ocean: 1, tower: 1, aerial: 1, sphere: 1.24 };
const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));
const { routes, programmes } = /*LINKS*/ {};
const text = (value) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const data = [
  {
    id: 'health',
    title: 'Health',
    dot: '#2679db',
    tag: 'How much can you tell',
    accent: 'just by looking?',
    body: 'Pain, fatigue and anxiety can be hard to see. Learn how they can affect daily life and how to support someone you care about.',
    cta: 'Explore our programmes',
    extra: 'Find local help',
    path: routes.help,
  },
  {
    id: 'knowledge',
    title: 'Knowledge',
    dot: '#c46375',
    tag: 'Who teaches you what',
    accent: 'you’re expected to know?',
    body: 'How does interest build up? Who owns the photos you post? Explore the money, technology and legal questions that come up in everyday life.',
    cta: 'Explore the programme',
  },
  {
    id: 'opportunity',
    title: 'Opportunity',
    dot: '#f2c467',
    tag: 'Where do you start',
    accent: 'without connections?',
    body: 'Find programmes open to you, learn what it takes to apply and explore ways to get your own idea off the ground.',
    cta: 'Find opportunities',
    url: routes.opportunities,
    extra: 'Our programme',
  },
];
const icon = (path, box = '0 0 24 24') =>
  '<svg viewBox="' +
  box +
  '" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  path +
  '</svg>';
const arrow = icon('<path d="M2 12h19m-7-7 7 7-7 7"/>'),
  ne = icon('<path d="M5 19 19 5M6 5h13v13"/>'),
  back = icon('<path d="M22 12H3m7-7-7 7 7 7"/>'),
  returnIcon = icon('<path d="M20 18v-5a4 4 0 0 0-4-4H3m6-6L3 9l6 6"/>');
// prettier-ignore
const pics=/*PICS*/{};
const tiers=/*TIERS*/{};
// The browser's zone chooses an approximate view. No coordinates are sent or stored.
// Read the identifier directly when possible. Creating a date formatter just
// to read its zone can delay the first paint on a phone.
function localRegion(zone = globalThis.Temporal?.Now?.timeZoneId?.() || Intl.DateTimeFormat().resolvedOptions().timeZone || '') {
  if (
    /Cairo|Alexandria|Beirut|Amman|Nicosia|Damascus|Gaza|Jerusalem|Hebron|Athens|Istanbul|Tripoli/.test(zone)
  )
    return 0;
  if (/Qatar|Dubai|Riyadh|Kuwait|Bahrain|Aden|Muscat|Baghdad|Tehran/.test(zone)) return 1;
  if (/^Europe|^Atlantic/.test(zone)) return 2;
  if (/^Africa|Indian\/(Mauritius|Antananarivo|Comoro)/.test(zone)) return 3;
  if (/Kolkata|Calcutta|Karachi|Kathmandu|Katmandu|Thimphu|Dhaka|Colombo|Kabul|Maldives|Tashkent/.test(zone))
    return 4;
  if (
    /Manila|Saigon|Ho_Chi_Minh|Singapore|Rangoon|Yangon|Bangkok|Jakarta|Brunei|Pontianak|Kuching|Phnom_Penh|Vientiane|Kuala_Lumpur|Dili|Makassar/.test(
      zone,
    )
  )
    return 6;
  if (/^Asia/.test(zone)) return 5;
  if (/^Australia|^Pacific/.test(zone)) return 7;
  if (
    /Argentina|Sao_Paulo|Santiago|Lima|Montevideo|Bogota|Caracas|Fortaleza|Recife|Rio_Branco|Asuncion|Manaus|Guayaquil|La_Paz|Belem|Cayenne|Maceio|Porto_Velho|Bahia|Guyana|Paramaribo|Araguaina|Cuiaba|Santarem/.test(
      zone,
    )
  )
    return 9;
  return /^America|^US\/|^Canada\//.test(zone) ? 8 : 0;
}
