// Country names for the checkout list. The website uses Intl.DisplayNames, which Hermes (Android) lacks,
// so the app carries its own names for the shop's country list (English is the stored value).
const N: Record<string, [ar: string, es: string, fr: string, ru: string, zh: string]> = {
  Palestine: ["فلسطين", "Palestina", "Palestine", "Палестина", "巴勒斯坦"],
  Jordan: ["الأردن", "Jordania", "Jordanie", "Иордания", "约旦"],
  Egypt: ["مصر", "Egipto", "Égypte", "Египет", "埃及"],
  Lebanon: ["لبنان", "Líbano", "Liban", "Ливан", "黎巴嫩"],
  "United Arab Emirates": ["الإمارات العربية المتحدة", "Emiratos Árabes Unidos", "Émirats arabes unis", "ОАЭ", "阿联酋"],
  "Saudi Arabia": ["السعودية", "Arabia Saudí", "Arabie saoudite", "Саудовская Аравия", "沙特阿拉伯"],
  Qatar: ["قطر", "Catar", "Qatar", "Катар", "卡塔尔"],
  Kuwait: ["الكويت", "Kuwait", "Koweït", "Кувейт", "科威特"],
  Bahrain: ["البحرين", "Baréin", "Bahreïn", "Бахрейн", "巴林"],
  Oman: ["عُمان", "Omán", "Oman", "Оман", "阿曼"],
  Spain: ["إسبانيا", "España", "Espagne", "Испания", "西班牙"],
  France: ["فرنسا", "Francia", "France", "Франция", "法国"],
  Germany: ["ألمانيا", "Alemania", "Allemagne", "Германия", "德国"],
  Italy: ["إيطاليا", "Italia", "Italie", "Италия", "意大利"],
  "United Kingdom": ["المملكة المتحدة", "Reino Unido", "Royaume-Uni", "Великобритания", "英国"],
  Netherlands: ["هولندا", "Países Bajos", "Pays-Bas", "Нидерланды", "荷兰"],
  Belgium: ["بلجيكا", "Bélgica", "Belgique", "Бельгия", "比利时"],
  Sweden: ["السويد", "Suecia", "Suède", "Швеция", "瑞典"],
  Russia: ["روسيا", "Rusia", "Russie", "Россия", "俄罗斯"],
  China: ["الصين", "China", "Chine", "Китай", "中国"],
  Turkey: ["تركيا", "Turquía", "Turquie", "Турция", "土耳其"],
  "United States": ["الولايات المتحدة", "Estados Unidos", "États-Unis", "США", "美国"],
  Canada: ["كندا", "Canadá", "Canada", "Канада", "加拿大"],
  Mexico: ["المكسيك", "México", "Mexique", "Мексика", "墨西哥"],
  Chile: ["تشيلي", "Chile", "Chili", "Чили", "智利"],
  Australia: ["أستراليا", "Australia", "Australie", "Австралия", "澳大利亚"],
};
const IDX: Record<string, number> = { ar: 0, es: 1, fr: 2, ru: 3, zh: 4 };

export function countryLabel(country: string, locale: string): string {
  const i = IDX[locale];
  return i === undefined ? country : (N[country]?.[i] ?? country);
}
