import { useState, useEffect, lazy, Suspense, type ReactNode } from 'react';
import Dashboard from './components/Dashboard/Dashboard';
import Connexion from './components/Connexion';
import ErrorBoundary from './components/ui/ErrorBoundary';
import { Toasts } from './components/ui/kit';
import { loadSession, loadPlanningSession } from './lib/suiviConfig';
import { auth, codeAChanger, sortir } from './lib/connexion';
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
  banque: () => import('./components/Banque/BanqueView'),
};
type Tool = 'home' | keyof typeof load;
const PlanDeCharge = lazy(load.planning), SuiviView = lazy(load.suivi), MaterielView = lazy(load.materiel), GestionView = lazy(load.gestion);
const FacturesView = lazy(load.factures), DevisView = lazy(load.devis), ClientsView = lazy(load.clients), HeuresView = lazy(load.heures), PlanView = lazy(load.plan), MarchesView = lazy(load.marches), BanqueView = lazy(load.banque);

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
  const [{ tool, arg }, setRoute] = useState(parseHash), [neuf, setNeuf] = useState(0);
  // null = the saved account has not been read yet (works without network)
  const [compte, setCompte] = useState<boolean | null>(null);
  const [role, setRole] = useState<PinRole | null>(() => (loadPlanningSession() ? 'patron' : loadSession()));
  const [aChanger, setAChanger] = useState(codeAChanger);
  useEffect(() => auth.onAuthStateChanged(u => { setAChanger(codeAChanger()); setCompte(!!u); }), []);
  const patron = !!compte && role === 'patron' && !aChanger;
  const entre = tool === 'suivi' ? patron || (!!compte && role === 'salarie') : patron;
  const dark = DARK.has(tool) && entre;

  useEffect(() => {
    const handler = () => setRoute(parseHash());
    const accueil = () => setNeuf(n => n + 1); // home asked from a sheet of the dashboard: start it again, closed
    window.addEventListener('hashchange', handler); window.addEventListener('accueil', accueil);
    return () => { window.removeEventListener('hashchange', handler); window.removeEventListener('accueil', accueil); };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.ui = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0E1914' : '#DCEBE1');
  }, [dark]);
  useEffect(() => {
    if (tool !== 'home' || !patron) return;
    const t = setTimeout(() => Object.values(load).forEach(f => { f().catch(() => undefined); }), 2500);
    return () => clearTimeout(t);
  }, [tool, patron]);

  let screen: ReactNode;
  if (compte === null) screen = <Loading dark={DARK.has(tool)} />;
  else if (!entre) screen = <Connexion key={String(compte)} connecte={compte} onEntree={r => { setRole(r); setAChanger(codeAChanger()); }} />;
  else if (tool === 'suivi') {
    screen = <SuiviView role={role!} onLogout={() => { setRole(null); sortir().catch(() => undefined); }} />;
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
      banque: () => <BanqueView arg={arg} />,
      marches: () => <MarchesView id={arg} />,
    }[tool]();
  }
  return (
    <ErrorBoundary key={tool === 'home' ? `home${neuf}` : tool} name={tool}>
      <Suspense fallback={<Loading dark={dark} />}>{screen}</Suspense>
      <Toasts />
    </ErrorBoundary>
  );
}
