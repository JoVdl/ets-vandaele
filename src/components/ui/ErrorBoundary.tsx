import { Component, type ReactNode } from 'react';

// A broken screen shows a way out instead of a blank page
export default class ErrorBoundary extends Component<{ children: ReactNode; name: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) {
    console.error(this.props.name, error);
    // A new version was published while the app stayed open: its old files are gone, one reload fixes it
    if (/dynamically imported module|Importing a module script failed|Failed to fetch dynamically/i.test(error.message)) {
      try {
        if (Date.now() - Number(sessionStorage.getItem('reload_once') ?? 0) > 30000) { sessionStorage.setItem('reload_once', String(Date.now())); location.reload(); }
      } catch { /* storage unavailable */ }
    }
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="ui ui-wall fixed inset-0 flex items-center justify-center p-6">
        <div className="ui-card rounded-[24px] p-6 max-w-sm text-center space-y-3">
          <p className="text-lg font-bold">Cet écran a rencontré un problème</p>
          <p className="text-sm text-[#56635D]">Tes données ne sont pas touchées. Recharge la page ; si ça continue, envoie ce message à Claude :</p>
          <p className="text-xs bg-black/[0.06] rounded-xl p-2.5 break-words">{this.props.name} : {this.state.error.message}</p>
          <button onClick={() => location.reload()} className="px-5 py-2.5 rounded-full bg-[#0A6CFF] text-white text-sm font-semibold">Recharger</button>
        </div>
      </div>
    );
  }
}
