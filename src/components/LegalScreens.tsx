import { ArrowRight, FileText, Scale } from 'lucide-react';

/**
 * Privacy Policy + Terms of Use screens (Hebrew).
 *
 * IMPORTANT — DRAFT ONLY: these texts are a plain-language draft written
 * for the Forge app. They are NOT certified legal advice and have NOT
 * been reviewed by a lawyer. The owner must have them reviewed by a
 * lawyer before the App Store submission, and update the "last updated"
 * date and contact details below. The same texts are published as
 * standalone pages in public/privacy.html and public/terms.html so they
 * can serve as the App Store privacy-policy URL.
 */

export type LegalKind = 'privacy' | 'terms';

type Section = { title: string; body: string[] };

const LAST_UPDATED = '25 בדצמבר 2026';
const CONTACT_PLACEHOLDER = '[כתובת אימייל לתמיכה — לעדכן לפני ההגשה]';

export const PRIVACY_SECTIONS: Section[] = [
  {
    title: '1. אילו נתונים נאספים',
    body: [
      'פרופיל: גיל, גובה, משקל, מין ביולוגי, רמת ניסיון באימונים ומטרה (עלייה במסה או ירידה במשקל), ויחידות מידה.',
      'תמונות גוף: תמונות שאתם מצלמים או מעלים לצורך ניתוח מבנה הגוף. התמונות משמשות אך ורק לניתוח המבנה ולהפקת המשוב והתוכנית, ולא לשום מטרה אחרת.',
      'מעקב: שקילות, מדידות, יומני אימון, יומן אוכל, פעילויות וצ׳ק־אינים.',
      'התקדמות ושימור: משימות יומיות, נקודות XP, רצפים, אתגרים וסיכומים שבועיים.',
      'חשבון (רק אם נרשמתם): כתובת אימייל וסיסמה, לצורך סנכרון בין מכשירים.',
      'נתוני Apple Health (רק אם אישרתם): נתוני בריאות שאתם בוחרים לשתף, כגון משקל וצעדים. הנתונים האלה נקראים מהמכשיר בלבד ומשמשים להצגת התקדמות.',
    ],
  },
  {
    title: '2. איפה נשמרים הנתונים',
    body: [
      'כברירת מחדל הכול נשמר מקומית, על המכשיר שלכם בלבד (localStorage ו־IndexedDB בדפדפן / באפליקציה).',
      'רק אם יצרתם חשבון והתחברתם, עותק של הנתונים נשמר בענן (Supabase) כדי לגבות אותם ולסנכרן בין מכשירים. בלי חשבון, שום נתון לא עוזב את המכשיר.',
      'התמונות נשמרות מקומית על המכשיר. תמונות אינן נשלחות לשרת אלא אם הפעלתם סנכרון ענן — וגם אז הן חלק מגיבוי החשבון שלכם בלבד.',
    ],
  },
  {
    title: '3. איך משתמשים בנתונים',
    body: [
      'הנתונים משמשים אך ורק כדי להפעיל את האפליקציה: בניית תוכנית אימונים, חישוב יעדים קלוריים, מעקב אחר התקדמות ומשוב על מבנה הגוף.',
      'התמונות משמשות אך ורק לניתוח מבנה הגוף. הן לא משמשות לזיהוי פנים, לא משותפות עם צדדים שלישיים ולא משמשות לפרסום.',
      'הנתונים לא נמכרים, לא מושכרים ולא משותפים עם מפרסמים או עם צדדים שלישיים למטרות שיווק.',
    ],
  },
  {
    title: '4. שיתוף עם צדדים שלישיים',
    body: [
      'Supabase — אחסון וסנכרון בענן, רק אם התחברתם לחשבון.',
      'Apple Health (HealthKit) — קריאה בלבד, רק נתונים שאישרתם, ורק על המכשיר.',
      'שום שירות פרסום, אנליטיקה או מעקב צד־שלישי לא מוטמע באפליקציה.',
    ],
  },
  {
    title: '5. ייצוא הנתונים',
    body: [
      'בכל זמן אפשר לייצא את כל הנתונים לקובץ גיבוי (JSON) מהמסך "גיבוי ושחזור" בעריכת הפרופיל. הקובץ נשמר אצלכם, על המכשיר.',
    ],
  },
  {
    title: '6. מחיקת נתונים ומחיקת חשבון',
    body: [
      'מחיקת כל הנתונים מהמכשיר: במסך "גיבוי ושחזור" בעריכת הפרופיל, כפתור "איפוס האפליקציה ומחיקת כל הנתונים".',
      'מחיקת החשבון: במסך עריכת הפרופיל, כפתור "מחיקת החשבון שלי". הפעולה מוחקת את כל הנתונים מהמכשיר, ואם הייתם מחוברים — גם את שורת הנתונים המסונכרנת בענן — ומנתקת את החשבון.',
      'שימו לב: מחיקת זהות ההתחברות עצמה (משתמש ה־Auth בשרת) דורשת פעולה בצד השרת, והיא תושלם על ידי מפעיל האפליקציה לאחר בקשת המחיקה. לאחר מחיקת הנתונים לא נשמר אצלנו שום מידע אישי מזהה שלכם.',
      'לבקשות מחיקה או שאלות על פרטיות: ' + CONTACT_PLACEHOLDER,
    ],
  },
  {
    title: '7. ילדים',
    body: [
      'האפליקציה מיועדת לבוגרים מגיל 18 ומעלה, ואינה מיועדת לילדים מתחת לגיל 18. איננו אוספים ביודעין נתונים של ילדים.',
    ],
  },
  {
    title: '8. שינויים במדיניות',
    body: [
      'אם המדיניות תשתנה, נעדכן את התאריך למעלה ונציג הודעה באפליקציה. המשך השימוש לאחר שינוי מהווה הסכמה למדיניות המעודכנת.',
    ],
  },
];

export const TERMS_SECTIONS: Section[] = [
  {
    title: '1. מה האפליקציה עושה',
    body: [
      'Forge היא אפליקציית כושר אישית: היא בונה תוכניות אימונים, מחשבת יעדים קלוריים, עוקבת אחר התקדמות ונותנת משוב על מבנה הגוף על בסיס תמונות ונתונים שאתם מזינים.',
    ],
  },
  {
    title: '2. הכוונה כללית בלבד — לא ייעוץ רפואי',
    body: [
      'כל התוכן באפליקציה — תוכניות אימונים, המלצות תזונה, יעדים קלוריים ומשוב על תמונות — הוא הכוונה כללית בלבד ואינו ייעוץ רפואי, תזונתי או פיזיותרפי.',
      'לפני תחילת תוכנית אימונים חדשה או שינוי תזונתי משמעותי, מומלץ להתייעץ עם רופא או איש מקצוע מוסמך, במיוחד אם יש פציעה, מצב רפואי, הריון או כל מגבלה בריאותית.',
      'אם אתם חשים כאב, סחרחורת או כל תסמין חריג בזמן אימון — הפסיקו מיד ופנו לייעוץ רפואי.',
    ],
  },
  {
    title: '3. אחריות המשתמש',
    body: [
      'אתם אחראים לדיוק הנתונים שאתם מזינים (גיל, משקל, גובה, מצב בריאותי) ולהפעלת שיקול דעת בביצוע התרגילים.',
      'בצעו תרגילים רק בטכניקה נכונה ובעומס המתאים לכם. האפליקציה אינה יכולה לראות את הביצוע שלכם בזמן אמת ואינה מחליפה מאמן או מפקח.',
      'אין להזין נתונים של אדם אחר ללא הסכמתו, ואין להעלות תמונות של אדם אחר ללא הסכמתו.',
    ],
  },
  {
    title: '4. חשבון וסנכרון',
    body: [
      'השימוש באפליקציה אפשרי גם בלי חשבון — הכול נשמר מקומית על המכשיר.',
      'אם יצרתם חשבון, אתם אחראים לשמירה על הסיסמה ועל כל פעילות בחשבון. הודיעו לנו מיד אם יש חשד לשימוש לא מורשה.',
    ],
  },
  {
    title: '5. תוכן וקניין רוחני',
    body: [
      'כל התוכן, העיצוב והקוד של האפליקציה שייכים למפעיל האפליקציה, למעט נתונים שאתם מזינים — אלה שלכם.',
      'אין להעתיק, להפיץ או לעשות שימוש מסחרי בתוכן האפליקציה ללא אישור בכתב.',
    ],
  },
  {
    title: '6. האפליקציה ניתנת כמות שהיא (As-Is)',
    body: [
      'האפליקציה ניתנת לשימוש "כמות שהיא" (As-Is), ללא אחריות מכל סוג — מפורשת או משתמעת — לרבות התאמה למטרה מסוימת, זמינות רציפה או היעדר תקלות.',
      'מפעיל האפליקציה לא יהיה אחראי לנזק ישיר או עקיף הנובע משימוש באפליקציה, לרבות פציעות, החמצת יעדים או אובדן נתונים שלא גובו.',
      'מומלץ לגבות את הנתונים בקובץ גיבוי מעת לעת (מסך "גיבוי ושחזור").',
    ],
  },
  {
    title: '7. שינויים ושירות',
    body: [
      'מפעיל האפליקציה רשאי לעדכן, לשנות או להפסיק חלקים מהשירות בכל זמן, ויעדכן על שינויים מהותיים בתנאים אלה.',
      'תנאים אלה יעודכנו מעת לעת, והגרסה העדכנית היא זו המוצגת באפליקציה.',
    ],
  },
  {
    title: '8. יצירת קשר',
    body: ['לשאלות, בקשות או דיווח על בעיה: ' + CONTACT_PLACEHOLDER],
  },
];

const META: Record<LegalKind, { title: string; icon: typeof FileText }> = {
  privacy: { title: 'מדיניות פרטיות', icon: FileText },
  terms: { title: 'תנאי שימוש', icon: Scale },
};

function DraftNotice() {
  return (
    <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm leading-relaxed text-amber-200">
      <p className="font-extrabold">טיוטה — לא ייעוץ משפטי</p>
      <p className="mt-1">
        המסמך הזה הוא טיוטה בלבד. הוא לא נבדק על ידי עורך דין ואינו מהווה ייעוץ משפטי מוסמך. לפני ההגשה
        ל־App Store יש להעביר אותו לבדיקה של עורך דין ולעדכן את פרטי הקשר ותאריך העדכון.
      </p>
    </div>
  );
}

export function LegalScreen({ kind, onBack }: { kind: LegalKind; onBack: () => void }) {
  const meta = META[kind];
  const sections = kind === 'privacy' ? PRIVACY_SECTIONS : TERMS_SECTIONS;
  const Icon = meta.icon;
  return (
    <div className="space-y-5">
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-sm font-bold text-stone-300 transition-colors hover:text-white"
      >
        <ArrowRight className="h-4 w-4" />
        חזרה להגדרות
      </button>
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-300">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl font-extrabold text-white">{meta.title}</h2>
          <p className="mt-0.5 text-xs text-stone-500">עדכון אחרון: {LAST_UPDATED}</p>
        </div>
      </div>
      <DraftNotice />
      {sections.map((section) => (
        <section key={section.title} className="space-y-2">
          <h3 className="text-base font-extrabold text-white">{section.title}</h3>
          {section.body.map((paragraph, i) => (
            <p key={i} className="text-sm leading-relaxed text-stone-300">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
      <p className="border-t border-stone-800 pt-4 text-xs text-stone-500">
        Forge — אפליקציית כושר אישית. הגרסה המלאה והמעודכנת של המסמך זמינה גם באתר האפליקציה.
      </p>
    </div>
  );
}

export function LegalLinks({ onOpen }: { onOpen: (kind: LegalKind) => void }) {
  return (
    <p className="text-center text-xs leading-relaxed text-stone-500">
      בשימוש באפליקציה אתם מסכימים ל
      <button onClick={() => onOpen('terms')} className="mx-1 font-semibold text-stone-300 underline decoration-stone-600 underline-offset-2 hover:text-white">
        תנאי השימוש
      </button>
      ול
      <button onClick={() => onOpen('privacy')} className="mx-1 font-semibold text-stone-300 underline decoration-stone-600 underline-offset-2 hover:text-white">
        מדיניות הפרטיות
      </button>
      .
    </p>
  );
}
