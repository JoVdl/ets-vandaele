import { useEffect, useRef, useState } from 'react';
import { Delete, Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react';
import { changerCode, codeAChanger, entrer } from '../lib/connexion';
import type { PinRole } from '../types/suivi';

type Etape = 'code' | 'nouveau' | 'confirmer';

// One entrance for the whole app. The very first time, the old code has to be replaced by a longer one.
export default function Connexion({ connecte, onEntree }: { connecte: boolean; onEntree: (role: PinRole) => void }) {
  const [etape, setEtape] = useState<Etape>(() => (connecte && codeAChanger() ? 'nouveau' : 'code'));
  const [code, setCode] = useState('');
  const [premier, setPremier] = useState('');
  const [voir, setVoir] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const min = etape === 'code' ? 4 : 6;

  const valider = async () => {
    if (code.length < min || busy) return;
    setErr('');
    if (etape === 'nouveau') { setPremier(code); setCode(''); setEtape('confirmer'); return; }
    if (etape === 'confirmer' && code !== premier) { setErr('Les deux codes sont différents. Recommence.'); setCode(''); setPremier(''); setEtape('nouveau'); return; }
    setBusy(true);
    try {
      if (etape === 'code') {
        const role = await entrer(code);
        setCode('');
        if (codeAChanger()) setEtape('nouveau'); else onEntree(role);
      } else { await changerCode('patron', code); onEntree('patron'); }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Connexion indisponible'); setCode('');
      if (etape === 'confirmer') { setPremier(''); setEtape('nouveau'); }
    } finally { setBusy(false); }
  };
  const taper = (t: string) => { setErr(''); setCode(c => (t === 'x' ? c.slice(0, -1) : c.length < 12 ? c + t : c)); };
  // Physical keyboard on a computer
  const agir = useRef({ valider, taper });
  useEffect(() => { agir.current = { valider, taper }; });
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (/^\d$/.test(e.key)) agir.current.taper(e.key); else if (e.key === 'Backspace') agir.current.taper('x'); else if (e.key === 'Enter') { e.preventDefault(); agir.current.valider(); } };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);

  const T = {
    code: { titre: 'ETS Vandaele', texte: 'Tape ton code pour entrer', bouton: 'Entrer' },
    nouveau: { titre: 'Choisis un nouveau code', texte: 'L\'ancien n\'est plus assez sûr. De 6 à 12 chiffres, pas une date de naissance ni une suite.', bouton: 'Continuer' },
    confirmer: { titre: 'Tape-le une deuxième fois', texte: 'Pour être sûr qu\'il est bien noté.', bouton: 'Enregistrer ce code' },
  }[etape];
  return (
    <div className="ui ui-wall fixed inset-0 overflow-y-auto"><div className="min-h-full flex flex-col items-center justify-center gap-5 px-6 py-8">
      <span className="w-16 h-16 rounded-[18px] bg-gradient-to-b from-[#5FA986] to-[#2B6B4E] text-white flex items-center justify-center shadow-lg">{etape === 'code' ? <LockKeyhole size={30} /> : <ShieldCheck size={30} />}</span>
      <div className="text-center max-w-xs"><h1 className="text-2xl font-bold tracking-tight">{T.titre}</h1><p className="text-sm text-[#40504A] mt-1">{T.texte}</p></div>
      <div className="flex items-center gap-2 min-h-[44px]">
        <span className="w-9" />
        <p aria-label={`${code.length} chiffres saisis`} className="min-w-[150px] text-center text-2xl font-semibold tracking-[.3em] tabular-nums">{voir ? code : '●'.repeat(code.length)}<span className="text-black/20">{'○'.repeat(Math.max(0, min - code.length))}</span></p>
        <button type="button" onClick={() => setVoir(v => !v)} aria-label={voir ? 'Cacher le code' : 'Voir le code'} className="w-9 h-9 flex items-center justify-center text-[#56635D]">{voir ? <EyeOff size={18} /> : <Eye size={18} />}</button>
      </div>
      <p role="alert" className="text-sm font-medium text-[#A80016] min-h-[20px] text-center max-w-xs">{err}</p>
      <div className="grid grid-cols-3 gap-3">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'x'].map((t, i) => t === '' ? <span key={i} /> : (
          <button key={i} type="button" onClick={() => taper(t)} aria-label={t === 'x' ? 'Effacer' : t} className="w-[72px] h-[72px] rounded-full bg-white/70 hover:bg-white text-2xl font-medium flex items-center justify-center active:scale-95 transition shadow-sm">{t === 'x' ? <Delete size={22} /> : t}</button>))}
      </div>
      <button type="button" onClick={valider} disabled={code.length < min || busy} className="w-[240px] h-12 rounded-full bg-[#0A6CFF] text-white font-semibold disabled:opacity-40 active:scale-[.98] transition">{busy ? 'Vérification…' : T.bouton}</button>
    </div></div>
  );
}
