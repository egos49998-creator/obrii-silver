import type { Localized } from '../i18n/types'

export type Category = 'rings' | 'chains' | 'earrings' | 'bracelets' | 'pendants'

export const CATEGORIES: Category[] = ['rings', 'chains', 'earrings', 'bracelets', 'pendants']

/**
 * Procedural model recipe. The 3D layer builds every piece from this spec — no external models.
 * `seed` makes surface noise / engraving deterministic per product.
 */
export type ModelSpec =
  | {
      kind: 'ring'
      profile: 'knife' | 'band' | 'dome' | 'double' | 'signet'
      engraving: 'horizon' | 'hammered' | 'stars' | 'lines' | 'none'
      width: number // relative band width 0.5–2
    }
  | { kind: 'chain'; link: 'cable' | 'rope' | 'box'; thickness: number }
  | { kind: 'pendant'; shape: 'moon' | 'eclipse' }
  | { kind: 'earring'; shape: 'orbit' | 'drop' }
  | { kind: 'bracelet'; style: 'cuff' | 'links' }

export type SizeOption =
  | { type: 'ring'; values: number[] } // Ukrainian ring sizes, mm
  | { type: 'length'; values: number[] } // cm

export interface Product {
  id: string
  num: string
  category: Category
  price: number // UAH
  name: Localized
  tagline: Localized
  description: Localized
  material: Localized
  care: Localized
  weight: number // grams
  dimensions: Localized
  sizes?: SizeOption
  model: ModelSpec & { seed: number }
  badge?: 'new' | 'limited'
}

const RING_SIZES = [15, 15.5, 16, 16.5, 17, 17.5, 18, 18.5, 19]

const CARE_DEFAULT: Localized = {
  ua: 'Зберігайте в оксамитовому мішечку, окремо від інших прикрас. Протирайте сухою фланеллю. Знімайте перед басейном і сауною — срібло не любить хлор і сірку.',
  en: 'Keep in the velvet pouch, apart from other pieces. Wipe with dry flannel. Take it off before pools and saunas — silver dislikes chlorine and sulphur.',
}

export const PRODUCTS: Product[] = [
  {
    id: 'obrii',
    num: '01',
    category: 'rings',
    price: 4200,
    badge: 'limited',
    name: { ua: 'Обрій', en: 'Obrii' },
    tagline: { ua: 'Лінія, де ніч торкається води', en: 'The line where night touches water' },
    description: {
      ua: 'Каблучка з гострим, як лезо, профілем. По колу — одна тонка гравійована лінія, яку ми ведемо вручну різцем. Під світлом вона спалахує, у тіні зникає. Як обрій.',
      en: 'A ring with a blade-sharp profile. One fine engraved line runs around it, cut by hand with a graver. It flares in the light and vanishes in shadow. Like a horizon.',
    },
    material: { ua: 'Срібло 925, ручне гравіювання, дзеркальна поліровка', en: 'Sterling silver 925, hand engraving, mirror polish' },
    care: CARE_DEFAULT,
    weight: 6.4,
    dimensions: { ua: 'Ширина 4 мм, висота профілю 2,6 мм', en: 'Width 4 mm, profile height 2.6 mm' },
    sizes: { type: 'ring', values: RING_SIZES },
    model: { kind: 'ring', profile: 'knife', engraving: 'horizon', width: 1, seed: 11 },
  },
  {
    id: 'tysha',
    num: '02',
    category: 'rings',
    price: 3600,
    name: { ua: 'Тиша', en: 'Hush' },
    tagline: { ua: 'Сто ударів молотка — і жодного звуку', en: 'A hundred hammer strikes, not a sound' },
    description: {
      ua: 'Широка каблучка з кованою поверхнею. Кожна грань — слід молотка, тому світло ламається на сотні дрібних відблисків, ніби сніг під ліхтарем.',
      en: 'A wide hammered band. Every facet is a strike of the hammer, so light breaks into hundreds of small glints, like snow under a streetlamp.',
    },
    material: { ua: 'Срібло 925, ручне кування, сатинування', en: 'Sterling silver 925, hand forged, satin finish' },
    care: CARE_DEFAULT,
    weight: 8.1,
    dimensions: { ua: 'Ширина 7 мм, товщина 1,8 мм', en: 'Width 7 mm, thickness 1.8 mm' },
    sizes: { type: 'ring', values: RING_SIZES },
    model: { kind: 'ring', profile: 'band', engraving: 'hammered', width: 1.8, seed: 23 },
  },
  {
    id: 'misiats',
    num: '03',
    category: 'pendants',
    price: 3900,
    badge: 'new',
    name: { ua: 'Місяць', en: 'Crescent' },
    tagline: { ua: 'Шматок ночі на ланцюжку', en: 'A piece of night on a chain' },
    description: {
      ua: 'Підвіска-серп, вирізана з цільної пластини і вигнута так, щоб ловити світло лише внутрішнім краєм. Носиться близько до серця — там, де їй і місце.',
      en: 'A crescent cut from a solid plate and curved to catch light only on its inner edge. Worn close to the heart, where it belongs.',
    },
    material: { ua: 'Срібло 925, оксидування, ланцюжок у комплекті', en: 'Sterling silver 925, oxidised, chain included' },
    care: CARE_DEFAULT,
    weight: 4.2,
    dimensions: { ua: 'Підвіска 24 × 18 мм', en: 'Pendant 24 × 18 mm' },
    sizes: { type: 'length', values: [42, 45, 50, 55] },
    model: { kind: 'pendant', shape: 'moon', seed: 37 },
  },
  {
    id: 'orbita',
    num: '04',
    category: 'earrings',
    price: 3200,
    name: { ua: 'Орбіта', en: 'Orbit' },
    tagline: { ua: 'Маленькі планети біля скронь', en: 'Small planets at the temples' },
    description: {
      ua: 'Тонке кільце і срібна сфера, що ковзає по ньому з кожним рухом голови. Сережки, які ніколи не стоять на місці.',
      en: 'A slender hoop and a silver sphere that glides along it with every turn of the head. Earrings that never stand still.',
    },
    material: { ua: 'Срібло 925, рухома сфера, англійський замок', en: 'Sterling silver 925, gliding sphere, lever-back clasp' },
    care: CARE_DEFAULT,
    weight: 3.6,
    dimensions: { ua: 'Діаметр 22 мм, сфера 5 мм', en: 'Diameter 22 mm, sphere 5 mm' },
    model: { kind: 'earring', shape: 'orbit', seed: 41 },
  },
  {
    id: 'rosa',
    num: '05',
    category: 'earrings',
    price: 2800,
    name: { ua: 'Роса', en: 'Dew' },
    tagline: { ua: 'Те, що лишається на траві до світанку', en: 'What stays on the grass until dawn' },
    description: {
      ua: 'Срібні краплі, видуті зсередини, щоб бути легкими як повітря. Кожна відбиває кімнату догори дриґом — маленьке дзеркало для того, хто поруч.',
      en: 'Silver drops hollowed from within to weigh like air. Each one mirrors the room upside down — a tiny looking-glass for whoever is near.',
    },
    material: { ua: 'Срібло 925, порожнисті краплі, дзеркальна поліровка', en: 'Sterling silver 925, hollow drops, mirror polish' },
    care: CARE_DEFAULT,
    weight: 2.9,
    dimensions: { ua: 'Довжина 28 мм', en: 'Length 28 mm' },
    model: { kind: 'earring', shape: 'drop', seed: 53 },
  },
  {
    id: 'pivnich',
    num: '06',
    category: 'chains',
    price: 5400,
    name: { ua: 'Північ', en: 'Midnight' },
    tagline: { ua: 'Важкий ланцюг для довгих ночей', en: 'A heavy chain for long nights' },
    description: {
      ua: 'Масивний якірний ланцюг. Кожну ланку ми згинаємо і паяємо окремо — їх тут 128. Лягає на ключиці з відчутною, приємною вагою.',
      en: 'A substantial cable chain. Each link is bent and soldered on its own — 128 of them. It rests on the collarbone with a felt, pleasant weight.',
    },
    material: { ua: 'Срібло 925, ручна пайка ланок, карабін', en: 'Sterling silver 925, hand-soldered links, lobster clasp' },
    care: CARE_DEFAULT,
    weight: 24.5,
    dimensions: { ua: 'Ланка 6 × 4 мм', en: 'Link 6 × 4 mm' },
    sizes: { type: 'length', values: [45, 50, 55, 60] },
    model: { kind: 'chain', link: 'cable', thickness: 1.6, seed: 61 },
  },
  {
    id: 'nytka',
    num: '07',
    category: 'chains',
    price: 2400,
    name: { ua: 'Нитка', en: 'Thread' },
    tagline: { ua: 'Майже невидима. Майже', en: 'Nearly invisible. Nearly' },
    description: {
      ua: 'Тонкий ланцюжок «джгут», скручений так щільно, що виглядає суцільною срібною ниткою. Сам по собі — або як основа для підвіски.',
      en: 'A fine rope chain twisted so tightly it reads as one silver thread. Alone, or as the base for a pendant.',
    },
    material: { ua: 'Срібло 925, плетіння «джгут»', en: 'Sterling silver 925, rope weave' },
    care: CARE_DEFAULT,
    weight: 3.8,
    dimensions: { ua: 'Товщина 1,4 мм', en: 'Thickness 1.4 mm' },
    sizes: { type: 'length', values: [40, 45, 50] },
    model: { kind: 'chain', link: 'rope', thickness: 0.7, seed: 71 },
  },
  {
    id: 'pryplyv',
    num: '08',
    category: 'bracelets',
    price: 4800,
    badge: 'new',
    name: { ua: 'Приплив', en: 'Tide' },
    tagline: { ua: 'Хвиля, що застигла на зап’ясті', en: 'A wave frozen on the wrist' },
    description: {
      ua: 'Відкритий браслет-манжета, скручений, як хвиля в момент найвищої точки. Підлаштовується під руку і тримає форму роками.',
      en: 'An open cuff twisted like a wave at its crest. It adjusts to the wrist and holds its shape for years.',
    },
    material: { ua: 'Срібло 925, ручне скручування, оксидування в заглибинах', en: 'Sterling silver 925, hand twisted, oxidised recesses' },
    care: CARE_DEFAULT,
    weight: 19.2,
    dimensions: { ua: 'Внутрішній діаметр 58 мм, ширина 9 мм', en: 'Inner diameter 58 mm, width 9 mm' },
    model: { kind: 'bracelet', style: 'cuff', seed: 83 },
  },
  {
    id: 'suzirya',
    num: '09',
    category: 'rings',
    price: 3800,
    name: { ua: 'Сузір’я', en: 'Constellation' },
    tagline: { ua: 'Карта неба, яку можна носити', en: 'A sky chart you can wear' },
    description: {
      ua: 'Купольна каблучка, вкрита крихітними наколотими зірками. Розташування — небо над Києвом у ніч, коли ми відкрили майстерню.',
      en: 'A domed ring pricked with tiny stars. The pattern is the sky over Kyiv on the night we opened the workshop.',
    },
    material: { ua: 'Срібло 925, ручне пуансонування', en: 'Sterling silver 925, hand punched' },
    care: CARE_DEFAULT,
    weight: 7.3,
    dimensions: { ua: 'Ширина 6 мм, купол 2,2 мм', en: 'Width 6 mm, dome 2.2 mm' },
    sizes: { type: 'ring', values: RING_SIZES },
    model: { kind: 'ring', profile: 'dome', engraving: 'stars', width: 1.5, seed: 97 },
  },
  {
    id: 'zatemnennia',
    num: '10',
    category: 'pendants',
    price: 3400,
    name: { ua: 'Затемнення', en: 'Eclipse' },
    tagline: { ua: 'Коли світло на мить ховається', en: 'When light hides for a moment' },
    description: {
      ua: 'Два диски: темний оксидований і дзеркальний, зсунуті один відносно одного. Від кута погляду залежить, скільки світла лишилося.',
      en: 'Two discs, one darkened and one mirror-bright, set slightly apart. How much light remains depends on the angle you look from.',
    },
    material: { ua: 'Срібло 925, оксидування, дзеркальна поліровка', en: 'Sterling silver 925, oxidised and mirror-polished' },
    care: CARE_DEFAULT,
    weight: 5.1,
    dimensions: { ua: 'Діаметр 20 мм', en: 'Diameter 20 mm' },
    sizes: { type: 'length', values: [42, 45, 50, 55] },
    model: { kind: 'pendant', shape: 'eclipse', seed: 103 },
  },
  {
    id: 'vidlunnia',
    num: '11',
    category: 'rings',
    price: 4400,
    name: { ua: 'Відлуння', en: 'Echo' },
    tagline: { ua: 'Дві каблучки, що не можуть одна без одної', en: 'Two rings that cannot part' },
    description: {
      ua: 'Подвійна каблучка: дві тонкі шини, зʼєднані в одній точці. Вони тихо дзенькають, коли ви жестикулюєте — ніби відповідають.',
      en: 'A double ring: two slim bands joined at a single point. They chime softly when you gesture, as if answering back.',
    },
    material: { ua: 'Срібло 925, паяне зʼєднання, поліровка', en: 'Sterling silver 925, soldered joint, polished' },
    care: CARE_DEFAULT,
    weight: 5.8,
    dimensions: { ua: 'Дві шини по 2 мм', en: 'Two bands, 2 mm each' },
    sizes: { type: 'ring', values: RING_SIZES },
    model: { kind: 'ring', profile: 'double', engraving: 'lines', width: 1.2, seed: 113 },
  },
  {
    id: 'techiia',
    num: '12',
    category: 'bracelets',
    price: 4100,
    name: { ua: 'Течія', en: 'Current' },
    tagline: { ua: 'Рухається разом з вами', en: 'Moves the way you move' },
    description: {
      ua: 'Браслет із плоских овальних ланок, що перетікають одна в одну, як вода по камінню. Холодний на дотик першу секунду — і теплий уже назавжди.',
      en: 'A bracelet of flat oval links that flow into each other like water over stones. Cool to the touch for the first second, warm ever after.',
    },
    material: { ua: 'Срібло 925, плоскі ланки, потайний замок', en: 'Sterling silver 925, flat links, hidden clasp' },
    care: CARE_DEFAULT,
    weight: 14.6,
    dimensions: { ua: 'Ланка 9 × 6 мм', en: 'Link 9 × 6 mm' },
    sizes: { type: 'length', values: [17, 18, 19, 20] },
    model: { kind: 'bracelet', style: 'links', seed: 127 },
  },
]

export const getProduct = (id: string) => PRODUCTS.find((p) => p.id === id)

/** Related: same category first, then neighbours by number. */
export const getRelated = (id: string, n = 4) => {
  const p = getProduct(id)
  if (!p) return PRODUCTS.slice(0, n)
  const same = PRODUCTS.filter((x) => x.id !== id && x.category === p.category)
  const rest = PRODUCTS.filter((x) => x.id !== id && x.category !== p.category)
  return [...same, ...rest].slice(0, n)
}
