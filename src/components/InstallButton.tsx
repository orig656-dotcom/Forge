import { Download } from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';

/** Small install button shown only when the browser fires
 *  beforeinstallprompt (Chrome / Edge / Android). Renders nothing on
 *  iOS Safari, where users install via Share > Add to Home Screen. */
export default function InstallButton() {
  const { canInstall, install } = usePWAInstall();
  if (!canInstall) return null;
  return (
    <button
      onClick={install}
      aria-label="התקנת האפליקציה"
      title="התקנת האפליקציה"
      className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-emerald-400/60 bg-stone-900 text-emerald-300 transition-all hover:border-emerald-400 hover:text-white active:scale-95"
    >
      <Download className="h-5 w-5" />
    </button>
  );
}
