import type { LucideIcon } from 'lucide-react';
import { Plus } from 'lucide-react';

export const localDay = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60_000);
  return z.toISOString().slice(0, 10);
};

/** "YYYY-MM-DD" from a date input → ISO at local noon (today keeps the current time). */
export const dayToIso = (day: string) => (day === localDay() ? new Date().toISOString() : new Date(`${day}T12:00:00`).toISOString());

export const sameLocalDay = (iso: string, day: string) => localDay(new Date(iso)) === day;

export function MetricCard({
  icon: Icon,
  tone,
  title,
  subtitle,
  action,
  onAction,
  children,
}: {
  icon: LucideIcon;
  tone: string;
  title: string;
  subtitle?: React.ReactNode;
  action?: string;
  onAction?: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-stone-800 bg-stone-900 p-4 transition-colors hover:border-stone-700/80">
      <div className="mb-4 flex items-center gap-3">
        <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${tone}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-extrabold text-white">{title}</h2>
          {subtitle && <p className="text-xs text-stone-500">{subtitle}</p>}
        </div>
        {action && onAction && (
          <button
            onClick={onAction}
            className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-400/10 px-3 py-1.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/20 transition-all hover:bg-emerald-400/20 active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
            {action}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

export function Delta({ value, unit, goodWhen = 'down', digits = 1 }: { value: number; unit: string; goodWhen?: 'up' | 'down' | 'none'; digits?: number }) {
  const rounded = Number(value.toFixed(digits));
  if (rounded === 0) return <span className="num text-xs text-stone-500">±0</span>;
  const good = goodWhen === 'none' ? null : goodWhen === 'down' ? rounded < 0 : rounded > 0;
  const color = good === null ? 'text-stone-300' : good ? 'text-emerald-300' : 'text-amber-300';
  return (
    <span className={`num text-xs font-bold ${color}`}>
      {rounded > 0 ? '+' : ''}
      {rounded.toFixed(digits)} {unit}
    </span>
  );
}

export function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="mb-1.5 block text-xs font-semibold text-stone-400">{children}</span>;
}

export function UnitField({
  value,
  onChange,
  unit,
  placeholder,
  step = '0.1',
}: {
  value: string;
  onChange: (v: string) => void;
  unit: string;
  placeholder?: string;
  step?: string;
}) {
  return (
    <div className="relative">
      <input type="number" inputMode="decimal" step={step} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="field pe-14" />
      <span className="pointer-events-none absolute inset-y-0 end-4 flex items-center text-sm text-stone-500">{unit}</span>
    </div>
  );
}

export function DateField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <input type="date" value={value} max={localDay()} onChange={(e) => onChange(e.target.value)} className="field num text-base" />;
}
