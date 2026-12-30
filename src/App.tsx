import { useState, useEffect, lazy, Suspense, type ReactNode } from 'react';
import Dashboard from './components/Dashboard/Dashboard';
import PlanningPinGate from './components/PlanningPinGate';
import PinGate from './components/Suivi/PinGate';
import ErrorBoundary from './components/ui/ErrorBoundary';
import { Toasts } from './components/ui/kit';
import { loadSession, loadPlanningSession, saveSession } from './lib/suiviConfig';
import type { PinRole } from './types/suivi';

// Each tool is its own file, loaded on first use and prefetched once the dashboard is quiet
const load = {
  planning: () => import('./components/PlanDeCharge'),
  suivi: () => import('./components/Suivi/SuiviView'),
  materiel: () => import('./components/Materiel/MaterielView'),
  gestion: () => import('./components/Gestion/GestionView'),
  factures: () => import('./components/Factures/FacturesView'),
  devis: () => import('./components/Devis/DevisView'),
  clients: () => import('./components/Clients/ClientsView'),
  heures: () => import('./components/Heures/HeuresView'),
  plan: () => import('./components/Plan/PlanView'),
  marches: () => import('./components/Marches/MarchesView'),
};
type Tool = 'home' | keyof typeof load;
const PlanDeCharge = lazy(load.planning), SuiviView = lazy(load.suivi), MaterielView = lazy(load.materiel), GestionView = lazy(load.gestion);
const FacturesView = lazy(load.factures), DevisView = lazy(load.devis), ClientsView = lazy(load.clients), HeuresView = lazy(load.heures), PlanView = lazy(load.plan), MarchesView = lazy(load.marches);

const DARK = new Set<Tool>(['suivi']); // the tracking screen stays dark: used outdoors and at night

function isPwa(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches
    || (navigator as unknown as Record<string, unknown>).standalone === true;
}

// "#clients/abc" → tool "clients", detail "abc"
function parseHash(): { tool: Tool; arg?: string } {
  const [name, ...rest] = decodeURIComponent(location.hash.slice(1)).split('/');
  if (name in load) return { tool: name as Tool, arg: rest.join('/') || undefined };
  // The home-screen app opens the tracking tool for the salarié, the dashboard for the patron
  if (isPwa() && !loadPlanningSession()) return { tool: 'suivi' };
  return { tool: 'home' };
}

function Loading({ dark }: { dark: boolean }) {
  return <div className={`fixed inset-0 flex items-center justify-center ${dark ? 'bg-[#0E1914]' : 'ui-wall'}`}><div className="w-7 h-7 rounded-full border-[3px] border-black/10 border-t-[#4E7D68] animate-spin" /></div>;
}

export default function App() {
  const [{ tool, arg }, setRoute] = useState(parseHash);
  const [planningOk, setPlanningOk] = useState(loadPlanningSession);
  const [suiviRole, setSuiviRole] = useState<PinRole | null>(loadSession);
  const dark = DARK.has(tool) || !planningOk;

  useEffect(() => {
    const handler = () => setRoute(parseHash());
    window.addEventListener('hashchange', handler);
    return () => window.removeEventListener('hashchange', handler);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.ui = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0E1914' : '#DCEBE1');
  }, [dark]);
  useEffect(() => {
    if (tool !== 'home' || !planningOk) return;
    const t = setTimeout(() => Object.values(load).forEach(f => { f().catch(() => undefined); }), 2500);
    return () => clearTimeout(t);
  }, [tool, planningOk]);

  let screen: ReactNode;
  if (tool === 'suivi') {
    screen = suiviRole ? <SuiviView role={suiviRole} onLogout={() => setSuiviRole(null)} /> : <PinGate onUnlock={setSuiviRole} />;
  } else if (!planningOk) {
    // The patron code opens every tool, the tracking one included
    screen = <PlanningPinGate onUnlock={() => { setPlanningOk(true); if (suiviRole !== 'patron') { saveSession('patron'); setSuiviRole('patron'); } }} />;
  } else {
    screen = {
      home: () => <Dashboard />,
      planning: () => <div style={{ height: '100dvh', display: 'flex', flexDirection: 'column' }}><PlanDeCharge openId={arg} /></div>,
      materiel: () => <MaterielView id={arg} />,
      gestion: () => <GestionView tab={arg} />,
      factures: () => <FacturesView id={arg} />,
      devis: () => <DevisView id={arg} />,
      clients: () => <ClientsView id={arg} />,
      heures: () => <HeuresView />,
      plan: () => <PlanView arg={arg} />,
      marches: () => <MarchesView id={arg} />,
    }[tool]();
  }
  return (
    <ErrorBoundary key={tool} name={tool}>
      <Suspense fallback={<Loading dark={dark} />}>{screen}</Suspense>
      <Toasts />
    </ErrorBoundary>
  );
}
