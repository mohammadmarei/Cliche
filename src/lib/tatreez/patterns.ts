// Default city patterns. Also used to seed Firestore. Text is a short, hedged
// description for a hackathon demo — have the team review before publishing.
import type { MotifKey } from "./motifs";

export type CityPattern = {
  slug: string;
  lat: number;
  lng: number;
  motifs: MotifKey[];
  palette: string[]; // [fabric, primary, secondary, accent]
  name: Record<string, string>;
  meaning: Record<string, string>;
};

export const CITY_PATTERNS: CityPattern[] = [
  {
    slug: "ramallah",
    lat: 31.9038,
    lng: 35.2034,
    motifs: ["palm", "star", "moon"],
    palette: ["#f4ecdd", "#b3202a", "#141414", "#5f6b2f"],
    name: { ar: "نخلة رام الله", en: "Ramallah Palm", es: "Palmera de Ramala" },
    meaning: {
      ar: "النخلة رمز العطاء والصمود، وتطريز رام الله معروف بالأحمر على الكتان الأبيض أو الأسود.",
      en: "The palm stands for generosity and steadfastness; Ramallah embroidery is known for red on white or black linen.",
      es: "La palmera simboliza la generosidad y la firmeza; el bordado de Ramala es conocido por el rojo sobre lino blanco o negro.",
    },
  },
  {
    slug: "jerusalem",
    lat: 31.7683,
    lng: 35.2137,
    motifs: ["star", "diamond", "blossom"],
    palette: ["#141414", "#c9a227", "#b3202a", "#2f6b4f"],
    name: { ar: "نجمة القدس", en: "Jerusalem Star", es: "Estrella de Jerusalén" },
    meaning: {
      ar: "النجمة الثمانية تزيّن الصدر وترمز للنور والبوصلة التي تهدي للبيت.",
      en: "The eight-point star adorns the chest panel — light, and a compass pointing home.",
      es: "La estrella de ocho puntas adorna el pecho: luz y una brújula que señala el hogar.",
    },
  },
  {
    slug: "bethlehem",
    lat: 31.7054,
    lng: 35.2024,
    motifs: ["star", "blossom", "moon"],
    palette: ["#1c1b3a", "#c9a227", "#b3202a", "#e8d9b5"],
    name: { ar: "قصب بيت لحم", en: "Bethlehem Couching", es: "Couching de Belén" },
    meaning: {
      ar: "بيت لحم مشهورة بالتحريري: خيوط ذهبية وفضية تُثبَّت على القماش برسوم زهرية.",
      en: "Bethlehem is famous for tahriri couching — gold and silver cords laid in floral curves.",
      es: "Belén es famosa por el tahriri: cordones dorados y plateados en curvas florales.",
    },
  },
  {
    slug: "hebron",
    lat: 31.5326,
    lng: 35.0998,
    motifs: ["cypress", "moon", "diamond"],
    palette: ["#f1e6d0", "#7a1f2b", "#d9822b", "#141414"],
    name: { ar: "سرو الخليل", en: "Hebron Cypress", es: "Ciprés de Hebrón" },
    meaning: {
      ar: "شجرة السرو رمز الخلود والثبات، والخليل معروفة بتطريز كثيف بألوان النبيذ والبرتقالي.",
      en: "The cypress means eternity and rootedness; Hebron is known for dense stitching in wine and orange.",
      es: "El ciprés significa eternidad y arraigo; Hebrón es conocida por un bordado denso en vino y naranja.",
    },
  },
  {
    slug: "gaza",
    lat: 31.5017,
    lng: 34.4668,
    motifs: ["amulet", "cypress", "diamond"],
    palette: ["#f4ecdd", "#8e1b4e", "#b3202a", "#2b2b2b"],
    name: { ar: "حجاب غزة", en: "Gaza Amulet", es: "Amuleto de Gaza" },
    meaning: {
      ar: "المثلث (الحجاب) رمز للحماية من العين، ويتكرر على أثواب غزة بألوان أرجوانية وحمراء.",
      en: "The triangle amulet (hijab) wards off the evil eye, repeated on Gaza dresses in purples and reds.",
      es: "El triángulo amuleto protege del mal de ojo; se repite en vestidos de Gaza en morados y rojos.",
    },
  },
  {
    slug: "jaffa",
    lat: 32.0504,
    lng: 34.7522,
    motifs: ["blossom", "cypress", "star"],
    palette: ["#f4ecdd", "#d9822b", "#5f6b2f", "#b3202a"],
    name: { ar: "زهر برتقال يافا", en: "Jaffa Orange Blossom", es: "Azahar de Jaffa" },
    meaning: {
      ar: "زهر البرتقال يحكي عن بيارات يافا وبحرها، ذكرى تنتقل من جيل إلى جيل.",
      en: "Orange blossom recalls Jaffa's groves by the sea — a memory handed down through generations.",
      es: "El azahar evoca los huertos de Jaffa junto al mar, un recuerdo que pasa de generación en generación.",
    },
  },
  {
    slug: "naqab",
    lat: 31.2518,
    lng: 34.7913,
    motifs: ["amulet", "diamond", "feather"],
    palette: ["#141414", "#b3202a", "#1f4e8c", "#e8d9b5"],
    name: { ar: "بدوي النقب", en: "Naqab Bedouin", es: "Beduino del Naqab" },
    meaning: {
      ar: "تطريز بدو النقب يعتمد على الأحمر والأزرق بأشكال هندسية جريئة.",
      en: "Naqab Bedouin embroidery uses bold geometric shapes in red and blue.",
      es: "El bordado beduino del Naqab usa formas geométricas audaces en rojo y azul.",
    },
  },
  {
    slug: "nablus",
    lat: 32.2211,
    lng: 35.2544,
    motifs: ["feather", "star", "cypress"],
    palette: ["#f1e6d0", "#5f6b2f", "#b3202a", "#141414"],
    name: { ar: "ريشة نابلس", en: "Nablus Feather", es: "Pluma de Nablus" },
    meaning: {
      ar: "الريشة والزيتون يرمزان للخفة والبركة في جبال نابلس.",
      en: "Feather and olive motifs speak of lightness and blessing in the hills of Nablus.",
      es: "La pluma y el olivo hablan de ligereza y bendición en las colinas de Nablus.",
    },
  },
];

export const patternBySlug = (slug: string) => CITY_PATTERNS.find((p) => p.slug === slug) ?? CITY_PATTERNS[0];
