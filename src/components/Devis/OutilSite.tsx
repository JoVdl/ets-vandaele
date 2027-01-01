import { useEffect, useRef, useState } from 'react';
import { Calculator, ExternalLink } from 'lucide-react';
import { brancher, pageOutil, versReleve, type Fenetre, type Releve } from '../../lib/outilSite';
import { Button, eur, MUTED, num } from '../ui/kit';

interface Resume { travaux: number; surface: number; berges: number; min: number; max: number; ttc: boolean }

// The estimation tool of the site itself, inside the app. Its result is read at any time, without filling in its last form.
export default function OutilSite({ onReleve, busy, action = 'Créer le devis' }: { onReleve: (r: Releve) => void; busy: boolean; action?: string }) {
  const ref = useRef<HTMLIFrameElement>(null), prix = useRef(false), [resume, setResume] = useState<Resume | null>(null), [err, setErr] = useState(false), [pret, setPret] = useState(false);
  const pont = () => (ref.current?.contentWindow as Fenetre | null)?.__devis;
  const prendre = () => { const p = pont(); if (p) onReleve(versReleve(JSON.parse(p.lire()), prix.current)); };
  const prendreRef = useRef(prendre); useEffect(() => { prendreRef.current = prendre; });
  const [page, setPage] = useState<string>();
  useEffect(() => { let vieux = false; pageOutil().then(h => { if (!vieux) setPage(h); }).catch(() => { if (!vieux) setErr(true); }); return () => { vieux = true; }; }, []);
  const charge = async () => {
    try { const w = ref.current!.contentWindow as Fenetre, p = brancher(w); p.fini = () => prendreRef.current(); p.demarrer(); setErr(false); prix.current = await p.pret; setPret(true); } catch { setErr(true); }
  };
  useEffect(() => { const t = setInterval(() => { try { const p = pont(); if (p) { const s = p.resume(); setResume(r => (JSON.stringify(r) === s ? r : JSON.parse(s))); } } catch { /* page changing */ } }, 900); return () => clearInterval(t); }, []);
  const ok = pret && !!resume?.travaux && resume.max > 0;
  return (
    <div className="ui-card rounded-[20px] overflow-hidden flex flex-col" style={{ height: 'max(560px, calc(100dvh - 190px))' }}>
      {err && <p className="p-4 text-sm text-[#A80016]">L'outil du site ne répond pas comme prévu. Vérifie la connexion, puis recharge la page. <a className="font-semibold underline" href="https://www.curagevandaele.fr/estimation.html" target="_blank" rel="noreferrer">Ouvrir le site <ExternalLink size={13} className="inline" /></a></p>}
      {page && <iframe ref={ref} srcDoc={page} title="Outil d'estimation du site" onLoad={charge} allow="geolocation" className="flex-1 w-full border-0 bg-white" />}
      <div className="flex flex-wrap items-center gap-3 p-3 sm:px-5 border-t border-black/[0.07]">
        <div className="flex-1 min-w-[150px]">
          {ok ? <><b className="block tabular-nums">{eur(Math.round(resume.min))} à {eur(Math.round(resume.max))} {resume.ttc ? 'TTC' : 'HT'}</b><span className={`block text-xs ${MUTED}`}>{[resume.surface && `${num(resume.surface)} m²`, resume.berges && `${num(resume.berges)} m de berge`].filter(Boolean).join(' · ') || 'Rien de mesuré pour l\'instant'}</span></>
            : <span className={`text-sm ${MUTED}`}>{pret ? 'Choisis les travaux et mesure : le prix apparaît ici.' : 'Ouverture de l\'outil du site…'}</span>}
        </div>
        <Button kind="primary" icon={Calculator} disabled={!ok || busy} onClick={prendre}>{busy ? 'Création…' : action}</Button>
      </div>
    </div>
  );
}
