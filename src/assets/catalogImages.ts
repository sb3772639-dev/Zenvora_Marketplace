import heroBanner from './images/hero_zenvora_marketplace_1795626283106.jpg';
import heroElectronicsBanner from './images/hero_slide_electronics_1795857306660.jpg';
import heroFashionBanner from './images/hero_slide_fashion_1795857306630.jpg';
import heroLifestyleBanner from './images/hero_slide_lifestyle_1795857307048.jpg';
import headphonesImg from './images/product_wireless_headphones_1795626282805.jpg';
import smartwatchImg from './images/product_smartwatch_pro_1795626284244.jpg';
import kurtaImg from './images/product_cotton_kurta_1795626284095.jpg';
import satchelImg from './images/product_leather_satchel_1795626284968.jpg';
import kettleImg from './images/product_home_kettle_1795626285350.jpg';
import serumImg from './images/product_skincare_serum_1795626285914.jpg';
import keyboardImg from './images/product_mechanical_keyboard_1795626286232.jpg';
import folioImg from './images/product_leather_folio_1795676085240.jpg';

export const CATALOG_IMAGES = {
  hero: heroBanner,
  heroElectronics: heroElectronicsBanner,
  heroFashion: heroFashionBanner,
  heroLifestyle: heroLifestyleBanner,
  headphones: headphonesImg,
  smartwatch: smartwatchImg,
  kurta: kurtaImg,
  satchel: satchelImg,
  kettle: kettleImg,
  serum: serumImg,
  keyboard: keyboardImg,
  folio: folioImg,
} as const;

export function resolveProductImageByName(name: string, categoryName = ''): string {
  const hay = `${name} ${categoryName}`.toLowerCase();

  if (/\b(headphone|earbud|earphone|airpod|audio|speaker|anc|headset)\b/.test(hay)) {
    return CATALOG_IMAGES.headphones;
  }
  if (/\b(watch|smartwatch|band|wearable|fitness|tracker)\b/.test(hay)) {
    return CATALOG_IMAGES.smartwatch;
  }
  if (/\b(kurta|shawl|shalwar|kameez|shirt|apparel|fashion|cotton|clothing|dress)\b/.test(hay)) {
    return CATALOG_IMAGES.kurta;
  }
  if (/\b(folio|sleeve|organizer|pouch|case)\b/.test(hay)) {
    return CATALOG_IMAGES.folio;
  }
  if (/\b(satchel|bag|leather|messenger|backpack|wallet|handbag|briefcase)\b/.test(hay)) {
    return CATALOG_IMAGES.satchel;
  }
  if (/\b(kettle|coffee|tea|kitchen|home|appliance|cookware|mug|pot)\b/.test(hay)) {
    return CATALOG_IMAGES.kettle;
  }
  if (/\b(serum|cream|skincare|vitamin|beauty|lotion|face|skin|care|cleanser)\b/.test(hay)) {
    return CATALOG_IMAGES.serum;
  }
  if (/\b(keyboard|mechanical|laptop|mouse|computing|desk|pc|monitor|keycap)\b/.test(hay)) {
    return CATALOG_IMAGES.keyboard;
  }

  return CATALOG_IMAGES.hero;
}
