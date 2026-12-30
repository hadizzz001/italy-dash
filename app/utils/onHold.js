// Main references that must not be ordered now, whatever stock is left (client's decisions of
// 29 December 2026). The shop may show them, with no way to order; the server refuses them in
// an order. Their stock, their codes and the orders already placed are never changed by this.
// Same rule in the dashboard (app/utils/onHold.js, the same file) and in SCENTO ONE
// (src/lib/sku.ts): change all three together. Server only: these names are not public yet.

// SDI 094 and above are frozen until their official launch.
const LAST_ON_SALE = 93;
// Launched, with the client's approval: add their numbers here, e.g. [94, 95].
const LAUNCHED = [];
// Out of stock until further notice: 050, Hermès 24 Faubourg.
const OUT_OF_STOCK = [50];

// The names of 094, 095, 096… (January 2027 catalogue), for a product saved without its SDI code.
const NAMES_FROM_094 = [
  "Rusace d'Erba", 'Rusace di Spello', 'Rusace di Salina', 'Rusace di Siena', 'Rusace di Matera', 'Rusace di Lecce',
  'Rusace di Lampedusa', "Rusace d'Assisi", 'Rusace di Cefalù', "Rusace d'Erice", 'Rusace di Sanremo', "Rusace d'Alba",
  'Rusace di Pienza', 'Rusace di Ravello', 'Rusace di Modena', 'Dolce & Gabbana Light Blue', 'Gucci Flora Gorgeous Gardenia',
  'Giorgio Armani Acqua di Gioia', 'Elie Saab Girl of Now', 'Dior Addict', 'Jean Paul Gaultier La Belle', 'Rabanne Olympéa',
  'Kayali Eden Sparkling Lychee 39', 'Prada Paradigme', 'Dolce & Gabbana The One', 'Jean Paul Gaultier Le Male Elixir',
  'Lalique Encre Noire Pour Homme', "Issey Miyake L'Eau d'Issey Pour Homme", 'Christian Dior Oud Ispahan', 'Louis Vuitton Imagination',
  'Christian Dior Gris Dior', 'Giardini di Toscana Bianco Latte', 'Nasomatto Black Afgano', 'Sospiro Accento', 'Xerjoff Casamorati Lira',
  'Marc-Antoine Barrois Ganymede', 'Giorgio Armani Privé Rouge Malachite', 'Montale Arabians Tonka', 'Montale Intense Café',
  'Mancera Red Tobacco', 'Mancera Roses Vanille', 'Parfums de Marly Althaïr', 'Parfums de Marly Valaya Exclusif',
  'Jo Malone English Pear & Freesia', 'Jo Malone Oud & Bergamot', 'Maison Francis Kurkdjian Gentle Fluidity Silver',
  'Maison Francis Kurkdjian Oud Satin Mood',
];

// "SCENTO d'ITALIA  Dior Addict (EDP)" → "dioraddict"
const plain = (title) =>
  String(title ?? '').replace(/\(.*?\)/g, '').normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^scentoditalia/, '');
const NUMBER_OF = new Map(NAMES_FROM_094.map((name, i) => [plain(name), 94 + i]));

// 136 for SDIL136 or 5282033136. The Per Te references have PT codes and share SDI 059.
const CODES = [/\bSDI[A-Z]{1,2}[ -]?(\d{3})\b/i, /\b5282033(\d{3})\b/];

/** 'Coming Soon' or 'Out of Stock' for a product that must not be ordered now, otherwise ''. */
export function holdOn(sku, description, title) {
  const text = `${sku} ${description}`;
  const digits = CODES.map((code) => code.exec(text)?.[1]).find(Boolean);
  const number = digits ? Number(digits) : NUMBER_OF.get(plain(title)) ?? 0;
  if (OUT_OF_STOCK.includes(number)) return 'Out of Stock';
  return number > LAST_ON_SALE && !LAUNCHED.includes(number) ? 'Coming Soon' : '';
}
