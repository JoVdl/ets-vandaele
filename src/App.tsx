import { useState, useEffect } from 'react';
import Dashboard from './components/Dashboard/Dashboard';
import PlanDeCharge from './components/PlanDeCharge';
import PlanningPinGate from './components/PlanningPinGate';
import PinGate from './components/Suivi/PinGate';
import SuiviView from './components/Suivi/SuiviView';
import MaterielView from './components/Materiel/MaterielView';
import GestionView from './components/Gestion/GestionView';
import { loadSession, loadPlanningSession, saveSession } from './lib/suiviConfig';
import type { PinRole } from './types/suivi';

type Tool = 'home' | 'planning' | 'suivi' | 'materiel' | 'gestion';

function isPwa(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches
    || (navigator as unknown as Record<string, unknown>).standalone === true;
}

function getToolFromHash(): Tool {
  const h = location.hash;
  if (h === '#planning') return 'planning';
  if (h === '#suivi')    return 'suivi';
  if (h === '#materiel') return 'materiel';
  if (h === '#gestion') return 'gestion';
  // When launched from home screen (PWA), go directly to suivi
  if (isPwa()) return 'suivi';
  return 'home';
}

export default function App() {
  const [tool, setTool]           = useState<Tool>(getToolFromHash);
  const [planningOk, setPlanningOk] = useState(loadPlanningSession);
  const [suiviRole, setSuiviRole] = useState<PinRole | null>(loadSession);

  useEffect(() => {
    const handler = () => setTool(getToolFromHash());
    window.addEventListener('hashchange', handler);
    return () => window.removeEventListener('hashchange', handler);
  }, []);

  if (tool === 'planning') {
    if (!planningOk) return <PlanningPinGate onUnlock={() => { setPlanningOk(true); if (suiviRole !== 'patron') { saveSession('patron'); setSuiviRole('patron'); } }} />;
    return (
      <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
        <PlanDeCharge />
      </div>
    );
  }

  if (tool === 'materiel') {
    if (!planningOk) return <PlanningPinGate onUnlock={() => { setPlanningOk(true); if (suiviRole !== 'patron') { saveSession('patron'); setSuiviRole('patron'); } }} />;
    return <MaterielView onClose={() => { location.hash = ''; }} />;
  }

  if (tool === 'gestion') {
    if (!planningOk) return <PlanningPinGate onUnlock={() => { setPlanningOk(true); if (suiviRole !== 'patron') { saveSession('patron'); setSuiviRole('patron'); } }} />;
    return <GestionView onClose={() => { location.hash = ''; }} />;
  }

  if (tool === 'suivi') {
    if (!suiviRole) return <PinGate onUnlock={setSuiviRole} />;
    return <SuiviView role={suiviRole} onLogout={() => setSuiviRole(null)} />;
  }

  // Root is the patron dashboard: the patron code opens it
  return planningOk ? <Dashboard /> : <PlanningPinGate onUnlock={() => { setPlanningOk(true); if (suiviRole !== 'patron') { saveSession('patron'); setSuiviRole('patron'); } }} />;
}
