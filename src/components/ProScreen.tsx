import { useState } from 'react';
import { BarChart3, CalendarCheck2, Crown, History, Infinity as InfinityIcon, Sparkles, Trophy } from 'lucide-react';

/**
 * Pro screen — UI only. There is deliberately NO real payment here:
 * no charge, no card details, no payment API call, and no fake "purchase
 * successful" state. The Upgrade button only shows an honest message that
 * payment will be set up later (Stripe / App Store). When a real paywall is
 * added, wire it to this button and gate features with `isPro`.
 */

export type ProFeature = {
  icon: typeof Sparkles;
  title: string;
  description: string;
};

export const PRO_FEATURES: ProFeature[] = [
  {
    icon: Sparkles,
    title: 'תוכניות מתקדמות',
    description: 'תוכניות אימון מותאמות אישית ומחזורי התקדמות מתקדמים, מעבר לתוכנית הבסיסית.',
  },
  {
    icon: InfinityIcon,
    title: 'צ׳ק-אינים ללא הגבלה',
    description: 'סריקות צ׳ק-אין וניתוחי גוף ללא מגבלת כמות — מתי שרוצים.',
  },
  {
    icon: History,
    title: 'היסטוריית מאמן AI מלאה',
    description: 'כל שיחות המאמן והניתוחים הקודמים נשמרים וזמינים לחזרה בכל זמן.',
  },
  {
    icon: BarChart3,
    title: 'דוחות התקדמות מפורטים',
    description: 'גרפים וניתוחים מעמיקים של משקל, כוח והתקדמות לאורך זמן.',
  },
  {
    icon: Trophy,
    title: 'אתגרים ומשימות בלעדיים',
    description: 'אתגרים מיוחדים לחברי Pro עם פרסים ודירוגים נוספים.',
  },
  {
    icon: CalendarCheck2,
    title: 'ימי הקפאה נוספים לרצף',
    description: 'יותר ימי הקפאה לרצף השבועי, כדי שלא תאבדו התקדמות בגלל יום אחד.',
  },
];

/** Small "Pro" badge to mark locked features anywhere in the app. */
export function ProBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-stone-950 ${className}`}
    >
      <Crown className="h-3 w-3" />
      PRO
    </span>
  );
}

export default function ProScreen({ isPro = false }: { isPro?: boolean }) {
  const [notice, setNotice] = useState<string | null>(null);

  const handleUpgrade = () => {
    // No payment is processed here on purpose. Show an honest message only.
    setNotice('התשלום עדיין לא הוגדר. בקרוב ניתן יהיה לשדרג ל־Pro דרך Stripe או App Store — לא חויבתם ולא נאספו פרטי תשלום.');
  };

  return (
    <section className="space-y-5 rounded-3xl border border-stone-800 bg-stone-900 p-5">
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-amber-400/15 text-amber-300">
          <Crown className="h-5 w-5" />
        </div>
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
            Forge Pro
            <ProBadge />
          </h2>
          <p className="mt-1 text-sm text-stone-400">
            {isPro
              ? 'יש לכם מנוי Pro פעיל — כל התכונות פתוחות.'
              : 'שדרגו כדי לפתוח את כל הכלים המתקדמים של Forge ולהתקדם מהר יותר.'}
          </p>
        </div>
      </div>

      <ul className="space-y-3">
        {PRO_FEATURES.map((feature) => (
          <li key={feature.title} className="flex items-start gap-3 rounded-2xl bg-stone-800/60 px-4 py-3">
            <feature.icon className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
            <div>
              <p className="text-sm font-bold text-white">{feature.title}</p>
              <p className="mt-0.5 text-sm text-stone-400">{feature.description}</p>
            </div>
          </li>
        ))}
      </ul>

      {!isPro && (
        <>
          <button
            onClick={handleUpgrade}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 px-6 py-3.5 text-sm font-extrabold text-stone-950 transition-all hover:bg-amber-300 active:scale-[0.98]"
          >
            <Crown className="h-4 w-4" />
            שדרוג ל־Pro
          </button>
          <p className="text-center text-xs text-stone-500">התשלום יוגדר בהמשך דרך Stripe או App Store. בינתיים אין חיוב.</p>
        </>
      )}

      {notice && (
        <p role="status" className="rounded-xl bg-amber-400/10 px-4 py-3 text-sm font-semibold text-amber-200">
          {notice}
        </p>
      )}
    </section>
  );
}
