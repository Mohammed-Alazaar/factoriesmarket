// Sample data for the v1 preview. Replace with Supabase queries once the database is connected.
import type { Lang } from "./i18n";

type T = { en: string; ar: string };
export const t = (v: T, lang: Lang) => v[lang];

export type Category = { slug: string; name: T };
export const categories: Category[] = [
  { slug: "plastics-packaging", name: { en: "Plastics & Packaging", ar: "البلاستيك والتغليف" } },
  { slug: "food-beverage", name: { en: "Food & Beverage", ar: "الأغذية والمشروبات" } },
  { slug: "building-materials", name: { en: "Building Materials", ar: "مواد البناء" } },
  { slug: "textiles-apparel", name: { en: "Textiles & Apparel", ar: "النسيج والملابس" } },
  { slug: "chemicals", name: { en: "Chemicals", ar: "الكيماويات" } },
  { slug: "metals-steel", name: { en: "Metals & Steel", ar: "المعادن والحديد" } },
  { slug: "furniture", name: { en: "Furniture", ar: "الأثاث" } },
  { slug: "paper-printing", name: { en: "Paper & Printing", ar: "الورق والطباعة" } },
  { slug: "electrical-equipment", name: { en: "Electrical Equipment", ar: "المعدات الكهربائية" } },
  { slug: "machinery", name: { en: "Machinery", ar: "الآلات" } },
  { slug: "agriculture", name: { en: "Agriculture", ar: "الزراعة" } },
  { slug: "health-beauty", name: { en: "Health & Beauty", ar: "الصحة والتجميل" } },
];

export type Supplier = {
  id: string;
  name: T;
  type: T;
  products: T;
  city: T;
  country: T;
  about: T;
};

export const suppliers: Supplier[] = [
  {
    id: "s1",
    name: { en: "Sample Packaging Factory", ar: "مصنع تغليف (نموذج)" },
    type: { en: "Manufacturer", ar: "مصنع" },
    products: { en: "PET bottles, preforms, caps", ar: "عبوات PET، قوالب أولية، أغطية" },
    city: { en: "Amman", ar: "عمّان" },
    country: { en: "Jordan", ar: "الأردن" },
    about: {
      en: "Sample listing. A plastic packaging manufacturer producing food-grade PET bottles and caps for beverage and food brands.",
      ar: "قائمة نموذجية. مصنع تغليف بلاستيكي ينتج عبوات PET وأغطية مخصصة للأغذية لعلامات المشروبات والأغذية.",
    },
  },
  {
    id: "s2",
    name: { en: "Sample Ceramics Factory", ar: "مصنع سيراميك (نموذج)" },
    type: { en: "Manufacturer", ar: "مصنع" },
    products: { en: "Ceramic & porcelain tiles", ar: "بلاط سيراميك وبورسلان" },
    city: { en: "Cairo", ar: "القاهرة" },
    country: { en: "Egypt", ar: "مصر" },
    about: {
      en: "Sample listing. Produces floor and wall tiles for residential and commercial projects.",
      ar: "قائمة نموذجية. ينتج بلاط الأرضيات والجدران للمشاريع السكنية والتجارية.",
    },
  },
  {
    id: "s3",
    name: { en: "Sample Textile Mill", ar: "مصنع نسيج (نموذج)" },
    type: { en: "Manufacturer & Trader", ar: "مصنع وتاجر" },
    products: { en: "Cotton and blended fabrics", ar: "أقمشة قطنية ومخلوطة" },
    city: { en: "Bursa", ar: "بورصة" },
    country: { en: "Turkey", ar: "تركيا" },
    about: {
      en: "Sample listing. Weaving and dyeing of cotton and blended fabrics for apparel and home textiles.",
      ar: "قائمة نموذجية. نسج وصباغة الأقمشة القطنية والمخلوطة للملابس والمفروشات.",
    },
  },
  {
    id: "s4",
    name: { en: "Sample Detergents Factory", ar: "مصنع منظفات (نموذج)" },
    type: { en: "Manufacturer", ar: "مصنع" },
    products: { en: "Household detergents", ar: "منظفات منزلية" },
    city: { en: "Riyadh", ar: "الرياض" },
    country: { en: "Saudi Arabia", ar: "السعودية" },
    about: {
      en: "Sample listing. Liquid and powder detergents, private label available.",
      ar: "قائمة نموذجية. منظفات سائلة ومسحوق، مع إمكانية التصنيع بعلامة خاصة.",
    },
  },
  {
    id: "s5",
    name: { en: "Sample Steel Works", ar: "مصنع حديد (نموذج)" },
    type: { en: "Manufacturer", ar: "مصنع" },
    products: { en: "Rebar, steel profiles", ar: "حديد تسليح، مقاطع حديدية" },
    city: { en: "Sharjah", ar: "الشارقة" },
    country: { en: "UAE", ar: "الإمارات" },
    about: {
      en: "Sample listing. Rolling mill producing reinforcement bars and steel profiles.",
      ar: "قائمة نموذجية. مصنع درفلة ينتج حديد التسليح والمقاطع الحديدية.",
    },
  },
  {
    id: "s6",
    name: { en: "Sample Olive Oil Press", ar: "معصرة زيت زيتون (نموذج)" },
    type: { en: "Manufacturer", ar: "مصنع" },
    products: { en: "Olive oil, pickles", ar: "زيت زيتون، مخللات" },
    city: { en: "Irbid", ar: "إربد" },
    country: { en: "Jordan", ar: "الأردن" },
    about: {
      en: "Sample listing. Cold-pressed olive oil in bottles and tins, private label available.",
      ar: "قائمة نموذجية. زيت زيتون معصور على البارد في عبوات زجاجية وتنكات، مع إمكانية العلامة الخاصة.",
    },
  },
];

export type Product = {
  id: string;
  name: T;
  category: string;
  supplierId: string;
  moq: T;
  description: T;
};

export const products: Product[] = [
  { id: "p1", name: { en: "PET Bottle 500ml, Food Grade", ar: "عبوة PET سعة 500 مل، صالحة للأغذية" }, category: "plastics-packaging", supplierId: "s1", moq: { en: "10,000 pcs", ar: "10,000 قطعة" }, description: { en: "Clear PET bottle, 28mm neck, suitable for water and juices.", ar: "عبوة PET شفافة، فوهة 28 مم، مناسبة للمياه والعصائر." } },
  { id: "p2", name: { en: "Extra Virgin Olive Oil 1L", ar: "زيت زيتون بكر ممتاز 1 لتر" }, category: "food-beverage", supplierId: "s6", moq: { en: "500 cartons", ar: "500 كرتونة" }, description: { en: "Glass bottle, 12 per carton. Private label on request.", ar: "عبوة زجاجية، 12 في الكرتونة. علامة خاصة عند الطلب." } },
  { id: "p3", name: { en: "Porcelain Tiles 60x60 cm", ar: "بلاط بورسلان 60×60 سم" }, category: "building-materials", supplierId: "s2", moq: { en: "1,000 m²", ar: "1,000 م²" }, description: { en: "Matte and polished finishes, several colours.", ar: "تشطيب مطفي ولامع، بعدة ألوان." } },
  { id: "p4", name: { en: "Cotton Fabric, Dyed", ar: "قماش قطني مصبوغ" }, category: "textiles-apparel", supplierId: "s3", moq: { en: "2,000 m", ar: "2,000 م" }, description: { en: "100% cotton, 150 cm width, custom colours.", ar: "قطن 100٪، عرض 150 سم، ألوان حسب الطلب." } },
  { id: "p5", name: { en: "Liquid Detergent 4L", ar: "منظف سائل 4 لتر" }, category: "chemicals", supplierId: "s4", moq: { en: "1,000 units", ar: "1,000 وحدة" }, description: { en: "Multi-purpose floor cleaner, several scents.", ar: "منظف أرضيات متعدد الاستخدامات، بعدة روائح." } },
  { id: "p6", name: { en: "Steel Rebar 12mm", ar: "حديد تسليح 12 مم" }, category: "metals-steel", supplierId: "s5", moq: { en: "25 tons", ar: "25 طن" }, description: { en: "Grade 60, 12 m lengths.", ar: "درجة 60، بطول 12 م." } },
  { id: "p7", name: { en: "HDPE Caps 28mm", ar: "أغطية HDPE مقاس 28 مم" }, category: "plastics-packaging", supplierId: "s1", moq: { en: "50,000 pcs", ar: "50,000 قطعة" }, description: { en: "Tamper-evident caps, custom colours.", ar: "أغطية بحلقة أمان، ألوان حسب الطلب." } },
  { id: "p8", name: { en: "Wall Tiles 30x60 cm", ar: "بلاط جدران 30×60 سم" }, category: "building-materials", supplierId: "s2", moq: { en: "800 m²", ar: "800 م²" }, description: { en: "Glazed ceramic for kitchens and bathrooms.", ar: "سيراميك مزجج للمطابخ والحمامات." } },
  { id: "p9", name: { en: "Bed Sheet Set, Cotton", ar: "طقم شراشف قطن" }, category: "textiles-apparel", supplierId: "s3", moq: { en: "1,000 sets", ar: "1,000 طقم" }, description: { en: "Hotel and hospital grade, white.", ar: "مواصفات فندقية ومستشفيات، أبيض." } },
  { id: "p10", name: { en: "Dishwashing Liquid 1L", ar: "سائل جلي 1 لتر" }, category: "chemicals", supplierId: "s4", moq: { en: "2,000 units", ar: "2,000 وحدة" }, description: { en: "Lemon scent, private label available.", ar: "برائحة الليمون، مع إمكانية العلامة الخاصة." } },
  { id: "p11", name: { en: "Steel Angle Bars", ar: "زوايا حديدية" }, category: "metals-steel", supplierId: "s5", moq: { en: "20 tons", ar: "20 طن" }, description: { en: "Equal angles, 25 to 100 mm.", ar: "زوايا متساوية من 25 إلى 100 مم." } },
  { id: "p12", name: { en: "Green Olives in Brine", ar: "زيتون أخضر مخلل" }, category: "food-beverage", supplierId: "s6", moq: { en: "300 cartons", ar: "300 كرتونة" }, description: { en: "Glass jars and tins, several sizes.", ar: "مرطبانات زجاجية وتنكات، بعدة أحجام." } },
];

export type BuyingRequest = { id: string; what: T; qty: T; country: T; date: T };

export const buyingRequests: BuyingRequest[] = [
  { id: "r1", what: { en: "Looking for 500ml PET bottles with caps", ar: "مطلوب عبوات PET سعة 500 مل مع أغطية" }, qty: { en: "50,000 pcs", ar: "50,000 قطعة" }, country: { en: "Iraq", ar: "العراق" }, date: { en: "Dec 10", ar: "10 ديسمبر" } },
  { id: "r2", what: { en: "Olive oil, private label", ar: "زيت زيتون بعلامة خاصة" }, qty: { en: "2 containers", ar: "حاويتان" }, country: { en: "Germany", ar: "ألمانيا" }, date: { en: "Dec 10", ar: "10 ديسمبر" } },
  { id: "r3", what: { en: "Floor tiles for hotel project", ar: "بلاط أرضيات لمشروع فندق" }, qty: { en: "8,000 m²", ar: "8,000 م²" }, country: { en: "Qatar", ar: "قطر" }, date: { en: "Dec 9", ar: "9 ديسمبر" } },
  { id: "r4", what: { en: "Hospital bed sheets, cotton", ar: "شراشف أسرّة مستشفيات، قطن" }, qty: { en: "3,000 sets", ar: "3,000 طقم" }, country: { en: "Kuwait", ar: "الكويت" }, date: { en: "Dec 9", ar: "9 ديسمبر" } },
  { id: "r5", what: { en: "Dishwashing liquid, 1L", ar: "سائل جلي 1 لتر" }, qty: { en: "1 container", ar: "حاوية واحدة" }, country: { en: "Libya", ar: "ليبيا" }, date: { en: "Dec 8", ar: "8 ديسمبر" } },
  { id: "r6", what: { en: "Steel rebar 16mm", ar: "حديد تسليح 16 مم" }, qty: { en: "200 tons", ar: "200 طن" }, country: { en: "Oman", ar: "عُمان" }, date: { en: "Dec 8", ar: "8 ديسمبر" } },
  { id: "r7", what: { en: "Cotton fabric for school uniforms", ar: "قماش قطني للزي المدرسي" }, qty: { en: "15,000 m", ar: "15,000 م" }, country: { en: "Jordan", ar: "الأردن" }, date: { en: "Dec 7", ar: "7 ديسمبر" } },
  { id: "r8", what: { en: "Wall tiles, white glossy", ar: "بلاط جدران أبيض لامع" }, qty: { en: "3,000 m²", ar: "3,000 م²" }, country: { en: "Saudi Arabia", ar: "السعودية" }, date: { en: "Dec 7", ar: "7 ديسمبر" } },
];

export const getSupplier = (id: string) => suppliers.find((s) => s.id === id);
export const getProduct = (id: string) => products.find((p) => p.id === id);
export const getCategory = (slug: string) => categories.find((c) => c.slug === slug);
