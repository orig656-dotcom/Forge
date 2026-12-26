import { useEffect } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { applyTheme, THEME_KEY, type ThemePreference } from '@/lib/theme';
import { useStoredState } from '@/lib/storage';

const OPTIONS: { id: ThemePreference; label: string; hint: string; icon: typeof Sun }[] = [
  { id: 'system', label: 'מערכת', hint: 'לפי הגדרות המכשיר', icon: Monitor },
  { id: 'dark', label: 'כהה', hint: 'המראה הנוכחי', icon: Moon },
  { id: 'light', label: 'בהיר', hint: 'רקע בהיר', icon: Sun },
];

/** Theme picker for the profile/settings sheet. Persisted as `forge.theme`. */
export default function ThemeSettings() {
  const [theme, setTheme] = useStoredState<ThemePreference>(THEME_KEY, 'system');

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Follow the OS while "system" is selected.
  useEffect(() => {
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = () => applyTheme('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);

  return (
    <section className="animate-fade-up rounded-3xl border border-stone-800 bg-stone-900 p-5">
      <h2 className="font-extrabold text-white">מראה האפליקציה</h2>
      <p className="mt-1 text-sm text-stone-400">בחרו ערכת צבעים בהירה או כהה — הבחירה נשמרת במכשיר.</p>
      <div className="mt-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="ערכת צבעים">
        {OPTIONS.map(({ id, label, hint, icon: Icon }) => (
          <button
            key={id}
            role="radio"
            aria-checked={theme === id}
            onClick={() => setTheme(id)}
            className={`flex flex-col items-center gap-1 rounded-2xl border px-2 py-3 text-sm font-bold transition-colors ${
              theme === id
                ? 'border-emerald-400 bg-emerald-400/10 text-emerald-300'
                : 'border-stone-800 bg-stone-950/60 text-stone-300 hover:border-stone-700'
            }`}
          >
            <Icon className="h-5 w-5" />
            {label}
            <span className="text-[11px] font-semibold text-stone-500">{hint}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
