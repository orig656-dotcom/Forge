import { Component, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { clearForgeStorage } from '@/lib/storage';
import { clearLegacyDb } from '@/lib/backup';

type Props = {
  children: ReactNode;
};

type State = {
  hasError: boolean;
};

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: { componentStack: string }): void {
    console.error('Forge crashed:', error, info.componentStack);
  }

  private retry = () => {
    this.setState({ hasError: false });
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

    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-stone-950 px-6 py-12 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-500/10">
          <AlertTriangle className="h-7 w-7 text-red-300" />
        </div>
        <h1 className="mt-6 text-2xl font-extrabold text-white">משהו השתבש</h1>
        <p className="mt-2 max-w-xs text-sm text-stone-400">
          האפליקציה נתקלה בשגיאה לא צפויה. הנתונים שלכם נשמרים במכשיר — אפשר לנסות שוב, או לאפס את הנתונים ולהתחיל מחדש.
        </p>
        <div className="mt-8 w-full max-w-xs space-y-3">
          <button onClick={this.retry} className="btn-primary">
            נסה שוב
          </button>
          <button
            onClick={this.resetData}
            className="w-full rounded-2xl border border-red-500/40 bg-red-500/10 px-6 py-4 text-base font-bold text-red-300 transition-colors hover:bg-red-500/20"
          >
            איפוס נתונים והתחלה מחדש
          </button>
        </div>
      </div>
    );
  }
}
