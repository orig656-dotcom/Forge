import { Component, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { clearForgeStorage } from '@/lib/storage';
import { clearLegacyDb } from '@/lib/backup';
import { isChunkLoadError, tryAutoReloadForChunkError } from '@/lib/chunkRecovery';

type Props = {
  children: ReactNode;
};

type State = {
  hasError: boolean;
  /** The error that was caught, shown in the details section for diagnosis. */
  error: Error | null;
};

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: { componentStack: string }): void {
    console.error('Forge crashed:', error, info.componentStack);
    // A stale chunk after a deploy self-heals with one automatic reload
    // (guarded against loops in chunkRecovery.ts). This covers chunk
    // errors that reach the boundary without going through lazyRetry.
    // If the guard already fired very recently, this is a no-op and the
    // friendly "new version" screen below is shown instead.
    tryAutoReloadForChunkError(error);
  }

  private retry = () => {
    // A chunk-load failure cannot be fixed by re-rendering: the rejected
    // dynamic import is cached, so reload the page to fetch it again.
    if (isChunkLoadError(this.state.error)) {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, error: null });
  };

  private resetData = async () => {
    clearForgeStorage();
    await clearLegacyDb().catch(() => {
      // The database may not exist yet; localStorage is already cleared either way.
    });
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;

    // A chunk-load error means a new version was just released and the old
    // shell references chunks that no longer exist — this is not a crash
    // and must never look like one: no scary headline, and no data-reset
    // button (deleting the user's data cannot fix a stale chunk).
    const chunkError = isChunkLoadError(this.state.error);

    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-stone-950 px-6 py-12 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-500/10">
          <AlertTriangle className="h-7 w-7 text-red-300" />
        </div>
        <h1 className="mt-6 text-2xl font-extrabold text-white">
          {chunkError ? 'גרסה חדשה זמינה' : 'משהו השתבש'}
        </h1>
        <p className="mt-2 max-w-xs text-sm text-stone-400">
          {chunkError
            ? 'האפליקציה עודכנה לגרסה חדשה, וצריך רענון אחד קצר כדי לטעון אותה. הנתונים שלכם נשמרים במכשיר.'
            : 'האפליקציה נתקלה בשגיאה לא צפויה. הנתונים שלכם נשמרים במכשיר — אפשר לנסות שוב, או לאפס את הנתונים ולהתחיל מחדש.'}
        </p>
        {this.state.error && (
          <details className="mt-4 w-full max-w-xs rounded-xl border border-stone-800 bg-stone-900 p-3 text-start">
            <summary className="cursor-pointer text-xs font-bold text-stone-400">פרטי השגיאה</summary>
            <p dir="ltr" className="mt-2 break-words text-left font-mono text-[11px] leading-relaxed text-stone-500">
              {this.state.error.message}
            </p>
          </details>
        )}
        <div className="mt-8 w-full max-w-xs space-y-3">
          <button onClick={this.retry} className="btn-primary">
            {chunkError ? 'רענון האפליקציה' : 'נסה שוב'}
          </button>
          {!chunkError && (
            <button
              onClick={this.resetData}
              className="w-full rounded-2xl border border-red-500/40 bg-red-500/10 px-6 py-4 text-base font-bold text-red-300 transition-colors hover:bg-red-500/20"
            >
              איפוס נתונים והתחלה מחדש
            </button>
          )}
        </div>
      </div>
    );
  }
}
