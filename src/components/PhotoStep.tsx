import { useRef, useState } from 'react';
import { Camera, Check, Loader2, RotateCcw, ShieldCheck, Sparkles, Upload } from 'lucide-react';
import PoseGuide from '@/components/PoseGuide';
import { compressImage } from '@/lib/image';
import type { CapturedPhoto, Pose } from '@/types';

type Props = {
  photos: Partial<Record<Pose, CapturedPhoto>>;
  onChange: (pose: Pose, photo: CapturedPhoto | null) => void;
  onSubmit: () => void;
  submitLabel?: string;
  title?: string;
  disabled?: boolean;
};

const POSES: { pose: Pose; label: string; tips: string[] }[] = [
  {
    pose: 'front',
    label: 'חזית',
    tips: ['פנים למצלמה, כפות הרגליים ברוחב האגן', 'הידיים מעט מורחקות מהגוף', 'לעמוד זקוף ורגוע'],
  },
  {
    pose: 'side',
    label: 'צד',
    tips: ['להסתובב ב-90 מעלות כך שהכתף פונה למצלמה', 'הידיים רפויות לצד הגוף', 'להביט ישר קדימה'],
  },
  {
    pose: 'back',
    label: 'גב',
    tips: ['להסתובב עם הגב למצלמה', 'אותה עמידה כמו בתמונת החזית', 'הידיים מעט מורחקות מהגוף'],
  },
];

export default function PhotoStep({
  photos,
  onChange,
  onSubmit,
  submitLabel = 'נתחו את מבנה הגוף שלי',
  title = 'שלוש תמונות קצרות',
  disabled = false,
}: Props) {
  const [active, setActive] = useState<Pose>('front');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);

  const current = POSES.find((p) => p.pose === active)!;
  const photo = photos[active];
  const doneCount = POSES.filter((p) => photos[p.pose]).length;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('נא לבחור קובץ תמונה.');
      return;
    }
    setError('');
    setProcessing(true);
    try {
      const { data, previewUrl } = await compressImage(file);
      onChange(active, { pose: active, mediaType: 'image/jpeg', data, previewUrl });
      const next = POSES.find((p) => p.pose !== active && !photos[p.pose]);
      if (next) setTimeout(() => setActive(next.pose), 450);
    } catch {
      setError('לא הצלחנו לקרוא את התמונה. נסו תמונה אחרת.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="animate-fade-up space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-white">{title}</h1>
        <p className="mt-1 text-sm text-stone-400">התמקמו בתוך קו המתאר. בגדים צמודים ותאורה אחידה יעבדו הכי טוב.</p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {POSES.map(({ pose, label }) => {
          const has = !!photos[pose];
          const isActive = pose === active;
          return (
            <button
              key={pose}
              onClick={() => setActive(pose)}
              className={`relative flex aspect-[3/4] flex-col items-center justify-end overflow-hidden rounded-2xl border-2 pb-2 transition-all ${
                isActive ? 'border-emerald-400' : 'border-stone-800 hover:border-stone-700'
              }`}
            >
              {has ? (
                <img src={photos[pose]!.previewUrl} alt={`תמונת ${label}`} className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <PoseGuide pose={pose} className="absolute inset-x-0 top-2 mx-auto h-[70%] text-stone-600" />
              )}
              <span
                className={`relative z-10 flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                  has ? 'bg-emerald-400 text-stone-950' : 'bg-stone-900/90 text-stone-300'
                }`}
              >
                {has && <Check className="h-3 w-3" strokeWidth={3} />}
                {label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-3xl border border-stone-800 bg-stone-900">
        <div className="relative aspect-[3/4] w-full bg-gradient-to-b from-stone-900 to-stone-950">
          {photo ? (
            <>
              <img src={photo.previewUrl} alt={`תצוגה מקדימה של תמונת ${current.label}`} className="h-full w-full object-cover" />
              <PoseGuide pose={active} className="pointer-events-none absolute inset-0 m-auto h-[88%] text-emerald-300/40" />
            </>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="absolute inset-6 rounded-2xl border border-dashed border-stone-700" />
              <PoseGuide pose={active} className="h-[82%] text-emerald-400/70" />
              <div className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-stone-950/80 px-3 py-1 text-xs font-semibold text-emerald-300">
                מבט {current.label}
              </div>
            </div>
          )}
          {processing && (
            <div className="absolute inset-0 grid place-items-center bg-stone-950/70">
              <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
            </div>
          )}
        </div>

        <div className="space-y-3 p-4">
          <ul className="space-y-2">
            {current.tips.map((tip) => (
              <li key={tip} className="flex items-start gap-2.5 text-sm text-stone-300">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                {tip}
              </li>
            ))}
          </ul>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => cameraRef.current?.click()}
              disabled={processing}
              className="flex items-center justify-center gap-2 rounded-2xl bg-stone-800 py-3.5 text-sm font-semibold text-white transition-all hover:bg-stone-700 active:scale-[0.98]"
            >
              {photo ? <RotateCcw className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
              {photo ? 'צילום מחדש' : 'צלמו תמונה'}
            </button>
            <button
              onClick={() => uploadRef.current?.click()}
              disabled={processing}
              className="flex items-center justify-center gap-2 rounded-2xl border border-stone-700 py-3.5 text-sm font-semibold text-stone-200 transition-all hover:border-stone-500 active:scale-[0.98]"
            >
              <Upload className="h-4 w-4" />
              העלאה
            </button>
          </div>
          {photo && (
            <button
              onClick={() => onChange(active, null)}
              className="w-full text-center text-sm font-semibold text-stone-500 transition-colors hover:text-stone-300"
            >
              הסרת התמונה
            </button>
          )}
          {error && <p role="alert" className="text-sm font-semibold text-red-300">{error}</p>}
        </div>

        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFile} />
        <input ref={uploadRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
      </div>

      <div className="flex items-start gap-3 rounded-2xl bg-emerald-400/5 p-4 text-sm text-stone-300">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
        <p>התמונות אף פעם לא נשמרות בשרתים שלנו. אפשר לבחור לשמור אותן באופן פרטי במכשיר הזה, בצ׳ק-אינים שלכם.</p>
      </div>

      <button onClick={onSubmit} disabled={doneCount < 3 || processing || disabled} className="btn-primary">
        <Sparkles className="h-5 w-5" />
        {doneCount < 3 ? (
          3 - doneCount === 1 ? (
            'הוסיפו עוד תמונה אחת'
          ) : (
            <>
              הוסיפו עוד <span className="num">{3 - doneCount}</span> תמונות
            </>
          )
        ) : (
          submitLabel
        )}
      </button>
      {disabled && (
        <p className="text-center text-sm font-semibold text-stone-400">אין חיבור לאינטרנט — הניתוח דורש רשת</p>
      )}
    </div>
  );
}
