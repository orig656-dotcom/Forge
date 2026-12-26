/**
 * מאגר מאכלים נפוצים — ערכים תזונתיים ל-100 גרם.
 * הערכים הם ממוצעים מקובלים (USDA / משרד הבריאות) למזון כפי שהוא נאכל
 * (מבושל כשמצוין), ומיועדים למעקב יומי כללי — לא לייעוץ רפואי.
 * כל מאכל מזוהה לפי `id` יציב; החיפוש עובד בעברית ובאנגלית.
 */

export type FoodCategory = 'protein' | 'carbs' | 'dairy' | 'fruit' | 'veg' | 'fat' | 'other';

export const FOOD_CATEGORY_LABELS: Record<FoodCategory, string> = {
  protein: 'חלבון',
  carbs: 'פחמימות',
  dairy: 'מוצרי חלב',
  fruit: 'פירות',
  veg: 'ירקות',
  fat: 'שומנים',
  other: 'אחר',
};

export type Food = {
  id: string;
  /** שם בעברית — זה שמוצג ברשימה. */
  he: string;
  /** שם באנגלית + כינויים לחיפוש. */
  en: string;
  aliases?: string[];
  category: FoodCategory;
  /** ערכים ל-100 גרם. */
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** מנה נפוצה, אם יש (מוצגת כקיצור בחירה מהירה). */
  serving?: { grams: number; label: string };
};

export const FOODS: Food[] = [
  // ---- חלבון ----
  { id: 'chicken-breast', he: 'חזה עוף', en: 'chicken breast', aliases: ['עוף', 'chicken'], category: 'protein', kcal: 165, protein: 31, carbs: 0, fat: 3.6, serving: { grams: 150, label: 'מנה (150 ג׳)' } },
  { id: 'egg', he: 'ביצה', en: 'egg', aliases: ['ביצים', 'eggs'], category: 'protein', kcal: 155, protein: 13, carbs: 1.1, fat: 11, serving: { grams: 50, label: 'ביצה אחת (~50 ג׳)' } },
  { id: 'tuna-water', he: 'טונה במים (מסוננת)', en: 'tuna in water', aliases: ['טונה', 'tuna'], category: 'protein', kcal: 116, protein: 26, carbs: 0, fat: 1, serving: { grams: 120, label: 'קופסה (~120 ג׳)' } },
  { id: 'salmon', he: 'סלמון', en: 'salmon', aliases: ['דג סלמון'], category: 'protein', kcal: 206, protein: 22, carbs: 0, fat: 12, serving: { grams: 150, label: 'מנה (150 ג׳)' } },
  { id: 'ground-beef', he: 'בשר בקר טחון (10% שומן)', en: 'ground beef', aliases: ['בקר', 'בשר טחון', 'beef'], category: 'protein', kcal: 200, protein: 26, carbs: 0, fat: 10, serving: { grams: 150, label: 'מנה (150 ג׳)' } },
  { id: 'turkey-breast', he: 'חזה הודו', en: 'turkey breast', aliases: ['הודו', 'turkey'], category: 'protein', kcal: 135, protein: 30, carbs: 0, fat: 1, serving: { grams: 150, label: 'מנה (150 ג׳)' } },
  { id: 'tofu', he: 'טופו', en: 'tofu', category: 'protein', kcal: 76, protein: 8, carbs: 1.9, fat: 4.8, serving: { grams: 150, label: 'מנה (150 ג׳)' } },
  { id: 'whey', he: 'אבקת חלבון מי גבינה', en: 'whey protein powder', aliases: ['חלבון מי גבינה', 'אבקת חלבון', 'whey', 'שייק חלבון'], category: 'protein', kcal: 400, protein: 80, carbs: 6, fat: 5, serving: { grams: 30, label: 'סקופ (~30 ג׳)' } },
  { id: 'schnitzel', he: 'שניצל עוף מטוגן', en: 'fried chicken schnitzel', aliases: ['שניצל'], category: 'protein', kcal: 290, protein: 24, carbs: 14, fat: 15, serving: { grams: 150, label: 'מנה (150 ג׳)' } },
  { id: 'falafel', he: 'פלאפל', en: 'falafel', category: 'protein', kcal: 333, protein: 13, carbs: 32, fat: 18, serving: { grams: 100, label: 'כ-5 כדורים (100 ג׳)' } },

  // ---- פחמימות ----
  { id: 'rice-white', he: 'אורז לבן מבושל', en: 'white rice cooked', aliases: ['אורז', 'rice'], category: 'carbs', kcal: 130, protein: 2.7, carbs: 28, fat: 0.3, serving: { grams: 200, label: 'כוס מבושל (~200 ג׳)' } },
  { id: 'rice-brown', he: 'אורז מלא מבושל', en: 'brown rice cooked', aliases: ['אורז מלא'], category: 'carbs', kcal: 124, protein: 2.6, carbs: 26, fat: 1, serving: { grams: 200, label: 'כוס מבושל (~200 ג׳)' } },
  { id: 'oats', he: 'שיבולת שועל (יבשה)', en: 'oats', aliases: ['קוואקר', 'oatmeal', 'שיבולת'], category: 'carbs', kcal: 389, protein: 16.9, carbs: 66, fat: 6.9, serving: { grams: 50, label: 'חצי כוס יבשה (~50 ג׳)' } },
  { id: 'bread-white', he: 'לחם לבן', en: 'white bread', aliases: ['לחם'], category: 'carbs', kcal: 265, protein: 9, carbs: 49, fat: 3.2, serving: { grams: 30, label: 'פרוסה (~30 ג׳)' } },
  { id: 'bread-whole', he: 'לחם מלא', en: 'whole wheat bread', aliases: ['לחם מלא'], category: 'carbs', kcal: 247, protein: 13, carbs: 41, fat: 3.4, serving: { grams: 30, label: 'פרוסה (~30 ג׳)' } },
  { id: 'pita-white', he: 'פיתה לבנה', en: 'white pita', aliases: ['פיתה', 'pita'], category: 'carbs', kcal: 275, protein: 9, carbs: 55, fat: 1.2, serving: { grams: 60, label: 'פיתה אחת (~60 ג׳)' } },
  { id: 'pasta', he: 'פסטה מבושלת', en: 'pasta cooked', aliases: ['פסטה', 'ספגטי', 'spaghetti'], category: 'carbs', kcal: 158, protein: 5.8, carbs: 31, fat: 0.9, serving: { grams: 200, label: 'כוס מבושלת (~200 ג׳)' } },
  { id: 'potato', he: 'תפוח אדמה מבושל', en: 'potato boiled', aliases: ['תפוח אדמה', 'potato'], category: 'carbs', kcal: 87, protein: 1.9, carbs: 20, fat: 0.1, serving: { grams: 150, label: 'תפוח אדמה בינוני (~150 ג׳)' } },
  { id: 'sweet-potato', he: 'בטטה מבושלת', en: 'sweet potato', aliases: ['בטטה'], category: 'carbs', kcal: 90, protein: 2, carbs: 21, fat: 0.1, serving: { grams: 150, label: 'בטטה בינונית (~150 ג׳)' } },
  { id: 'quinoa', he: 'קינואה מבושלת', en: 'quinoa cooked', aliases: ['קינואה'], category: 'carbs', kcal: 120, protein: 4.4, carbs: 21, fat: 1.9, serving: { grams: 200, label: 'כוס מבושלת (~200 ג׳)' } },
  { id: 'lentils', he: 'עדשים מבושלות', en: 'lentils cooked', aliases: ['עדשים'], category: 'carbs', kcal: 116, protein: 9, carbs: 20, fat: 0.4, serving: { grams: 200, label: 'כוס מבושלת (~200 ג׳)' } },
  { id: 'bulgur', he: 'בורגול מבושל', en: 'bulgur cooked', aliases: ['בורגול'], category: 'carbs', kcal: 83, protein: 3.1, carbs: 18.6, fat: 0.2, serving: { grams: 200, label: 'כוס מבושל (~200 ג׳)' } },

  // ---- מוצרי חלב ----
  { id: 'cottage', he: 'קוטג׳ 5%', en: 'cottage cheese', aliases: ['קוטג', 'קוטג׳'], category: 'dairy', kcal: 98, protein: 11, carbs: 3.4, fat: 4.3, serving: { grams: 100, label: 'גביע קטן (100 ג׳)' } },
  { id: 'white-cheese', he: 'גבינה לבנה 5%', en: 'white cheese', aliases: ['גבינה לבנה'], category: 'dairy', kcal: 97, protein: 9.5, carbs: 3.5, fat: 5, serving: { grams: 100, label: '100 ג׳' } },
  { id: 'greek-yogurt', he: 'יוגורט יווני 0%', en: 'greek yogurt', aliases: ['יוגורט', 'yogurt'], category: 'dairy', kcal: 59, protein: 10, carbs: 3.6, fat: 0.4, serving: { grams: 150, label: 'גביע (~150 ג׳)' } },
  { id: 'milk', he: 'חלב 3%', en: 'milk', aliases: ['חלב'], category: 'dairy', kcal: 61, protein: 3.2, carbs: 4.8, fat: 3.3, serving: { grams: 200, label: 'כוס (200 מ״ל)' } },
  { id: 'yellow-cheese', he: 'גבינה צהובה 28%', en: 'yellow cheese', aliases: ['גבינה צהובה', 'עמק'], category: 'dairy', kcal: 350, protein: 25, carbs: 1, fat: 27, serving: { grams: 30, label: 'פרוסה (~30 ג׳)' } },

  // ---- פירות וירקות ----
  { id: 'banana', he: 'בננה', en: 'banana', category: 'fruit', kcal: 89, protein: 1.1, carbs: 23, fat: 0.3, serving: { grams: 120, label: 'בננה בינונית (~120 ג׳)' } },
  { id: 'apple', he: 'תפוח', en: 'apple', category: 'fruit', kcal: 52, protein: 0.3, carbs: 14, fat: 0.2, serving: { grams: 150, label: 'תפוח בינוני (~150 ג׳)' } },
  { id: 'strawberry', he: 'תותים', en: 'strawberries', aliases: ['תות'], category: 'fruit', kcal: 32, protein: 0.7, carbs: 7.7, fat: 0.3, serving: { grams: 150, label: 'כוס (~150 ג׳)' } },
  { id: 'tomato', he: 'עגבנייה', en: 'tomato', aliases: ['עגבניה'], category: 'veg', kcal: 18, protein: 0.9, carbs: 3.9, fat: 0.2, serving: { grams: 120, label: 'עגבנייה בינונית (~120 ג׳)' } },
  { id: 'cucumber', he: 'מלפפון', en: 'cucumber', category: 'veg', kcal: 15, protein: 0.7, carbs: 3.6, fat: 0.1, serving: { grams: 100, label: 'מלפפון בינוני (~100 ג׳)' } },
  { id: 'broccoli', he: 'ברוקולי מבושל', en: 'broccoli cooked', aliases: ['ברוקולי'], category: 'veg', kcal: 35, protein: 2.4, carbs: 7, fat: 0.4, serving: { grams: 150, label: 'כוס (~150 ג׳)' } },

  // ---- שומנים וממרחים ----
  { id: 'hummus', he: 'חומוס', en: 'hummus', category: 'fat', kcal: 166, protein: 7.9, carbs: 14.3, fat: 9.6, serving: { grams: 100, label: '100 ג׳' } },
  { id: 'tahini', he: 'טחינה גולמית', en: 'tahini', aliases: ['טחינה'], category: 'fat', kcal: 595, protein: 17, carbs: 18, fat: 54, serving: { grams: 30, label: 'כף (~30 ג׳)' } },
  { id: 'peanut-butter', he: 'חמאת בוטנים', en: 'peanut butter', aliases: ['חמאת בוטנים'], category: 'fat', kcal: 588, protein: 25, carbs: 20, fat: 50, serving: { grams: 30, label: 'כף (~30 ג׳)' } },
  { id: 'almonds', he: 'שקדים', en: 'almonds', aliases: ['שקד'], category: 'fat', kcal: 579, protein: 21, carbs: 22, fat: 50, serving: { grams: 30, label: 'חופן (~30 ג׳)' } },
  { id: 'olive-oil', he: 'שמן זית', en: 'olive oil', aliases: ['שמן'], category: 'fat', kcal: 884, protein: 0, carbs: 0, fat: 100, serving: { grams: 15, label: 'כף (~15 ג׳)' } },
  { id: 'avocado', he: 'אבוקדו', en: 'avocado', category: 'fat', kcal: 160, protein: 2, carbs: 9, fat: 15, serving: { grams: 100, label: 'חצי אבוקדו (~100 ג׳)' } },
];

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[׳׳']/g, '')
    .replace(/[^a-z\u0590-\u05ff0-9]+/g, ' ')
    .trim();

/** חיפוש מאכלים לפי שם בעברית, באנגלית או בכינוי. שאילתה ריקה מחזירה את כל המאכלים. */
export function searchFoods(query: string): Food[] {
  const q = normalize(query);
  if (!q) return FOODS;
  const words = q.split(' ').filter(Boolean);
  return FOODS.filter((f) => {
    const haystack = normalize([f.he, f.en, ...(f.aliases ?? []), FOOD_CATEGORY_LABELS[f.category]].join(' '));
    return words.every((w) => haystack.includes(w));
  });
}

export function findFood(id: string): Food | undefined {
  return FOODS.find((f) => f.id === id);
}
