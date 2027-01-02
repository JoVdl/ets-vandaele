import { useState } from 'react';
import { Send, Settings2, X } from 'lucide-react';
import { appelerCourrier, type useBoites } from '../../hooks/useCourrier';
import type { Modele } from '../../lib/reponseClient';
import { Button, Field, FIELD, MUTED, toast, toastError } from '../ui/kit';

type Courrier = ReturnType<typeof useBoites>;
// A suggested answer to correct, then to send from the patron's own address
export default function Redaction({ cle, mail, modeles, reponseA, courrier, onEnvoye, onFermer }: { cle: string; mail: string; modeles: Modele[]; reponseA?: string; courrier: Courrier; onEnvoye: () => void; onFermer: () => void }) {
  const garde = `brouillon_mail_${cle}`, [t, setT] = useState<{ modele: string; objet: string; corps: string; touche?: boolean }>(() => { try { const g = JSON.parse(sessionStorage.getItem(garde) ?? 'null'); if (g?.corps && g.touche) return g; } catch { /* none */ } return { modele: modeles[0].cle, objet: modeles[0].objet, corps: modeles[0].corps }; });
  const [sur, setSur] = useState(false), [busy, setBusy] = useState(false), [reglages, setReglages] = useState(false), [envoi, setEnvoi] = useState(() => crypto.randomUUID()), { boites } = courrier, boite = boites?.pro ? 'pro' : 'gmail', de = boites?.pro ?? boites?.gmail;
  const ecrire = (p: Partial<typeof t>) => { const x = { ...t, ...p }; setT(x); setSur(false); try { sessionStorage.setItem(garde, JSON.stringify(x)); } catch { /* not kept */ } };
  const choisir = (m: Modele) => { if (t.touche && !window.confirm('Remplacer le texte que tu as modifié ?')) return; ecrire({ modele: m.cle, objet: m.objet, corps: m.corps, touche: false }); };
  const envoyer = async () => {
    setBusy(true);
    try { await appelerCourrier({ action: 'envoyer', boite, a: mail, objet: t.objet, texte: t.corps, cle: envoi, nom: courrier.nom, reponseA }); sessionStorage.removeItem(garde); toast('Mail envoyé'); onEnvoye(); }
    catch (e) { toastError(e instanceof Error ? e.message : 'Envoi impossible'); if (!/messages envoyés/.test(String(e))) setEnvoi(crypto.randomUUID()); setSur(false); } finally { setBusy(false); }
  };
  if (reglages) return <Reglages courrier={courrier} onFermer={() => setReglages(false)} />;
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2"><div className="flex-1 flex gap-1.5 overflow-x-auto pb-1">{modeles.map((m, i) => <button key={m.cle} type="button" aria-pressed={t.modele === m.cle} onClick={() => choisir(m)} className={`flex-shrink-0 rounded-full px-3.5 py-2 text-[13px] font-semibold ${t.modele === m.cle ? 'bg-[#0B5A68] text-white' : 'bg-black/[0.06]'}`}>{m.titre}{i === 0 && t.modele !== m.cle ? ' (conseillé)' : ''}</button>)}</div><button type="button" onClick={onFermer} aria-label="Fermer la réponse" className="w-9 h-9 flex-shrink-0 rounded-full bg-black/[0.06] flex items-center justify-center"><X size={16} /></button></div>
      <input aria-label="Objet du mail" value={t.objet} onChange={e => ecrire({ objet: e.target.value, touche: true })} className={`${FIELD} font-semibold`} />
      <textarea aria-label="Texte du mail" value={t.corps} onChange={e => ecrire({ corps: e.target.value, touche: true })} className={`${FIELD} min-h-[46dvh] sm:min-h-[260px] leading-relaxed`} />
      <div className="flex flex-wrap items-center gap-2">
        <p className={`flex-1 min-w-[190px] text-xs ${MUTED}`}>De <b className="text-[#1C1C1E] break-all">{de ?? (courrier.err || '…')}</b> à <b className="text-[#1C1C1E] break-all">{mail}</b></p>
        <Button icon={Settings2} onClick={() => setReglages(true)}>{boites && !boites.pro ? 'Mettre mon adresse pro' : 'Réglages'}</Button>
        <Button kind="primary" icon={Send} disabled={busy || !de || !t.objet.trim() || t.corps.trim().length < 5} onClick={() => (sur ? envoyer() : setSur(true))}>{busy ? 'Envoi…' : sur ? 'Confirmer l\'envoi' : 'Envoyer'}</Button>
      </div>
    </div>
  );
}

function Reglages({ courrier, onFermer }: { courrier: Courrier; onFermer: () => void }) {
  const { boites } = courrier, [a, setA] = useState(''), [mdp, setMdp] = useState(''), [busy, setBusy] = useState(false), [s, setS] = useState(courrier.signature), [n, setN] = useState(courrier.nom);
  const faire = async (f: () => Promise<unknown>, ok: string) => { setBusy(true); try { await f(); toast(ok); return true; } catch (e) { toastError(e instanceof Error ? e.message : 'Impossible'); return false; } finally { setBusy(false); } };
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2"><h3 className="flex-1 font-bold">Mon courrier</h3><button type="button" onClick={onFermer} aria-label="Revenir au mail" className="w-9 h-9 rounded-full bg-black/[0.06] flex items-center justify-center"><X size={16} /></button></div>
      {boites?.pro ? <div className="text-sm"><p>Tes mails partent de <b className="break-all">{boites.pro}</b>.</p><Button className="mt-2" disabled={busy} onClick={() => faire(courrier.oublier, 'Adresse retirée')}>Retirer cette adresse</Button></div> : (
        <form className="space-y-3" onSubmit={async e => { e.preventDefault(); if (await faire(() => courrier.relier(a, mdp), 'Adresse pro reliée')) { setA(''); setMdp(''); } }}>
          <p className="text-sm">{boites?.gmail ? <>Pour l'instant, tes mails partent de <b className="break-all">{boites.gmail}</b>. </> : ''}Relie ton adresse pro une seule fois : le mot de passe est vérifié, puis gardé sur le serveur, jamais dans l'application.</p>
          <div className="grid sm:grid-cols-2 gap-3"><Field label="Adresse pro"><input type="email" autoComplete="off" value={a} onChange={e => setA(e.target.value)} className={FIELD} /></Field><Field label="Mot de passe de cette boîte"><input type="password" autoComplete="new-password" value={mdp} onChange={e => setMdp(e.target.value)} className={FIELD} /></Field></div>
          <Button type="submit" kind="primary" disabled={busy || !a.includes('@') || !mdp}>{busy ? 'Vérification…' : 'Relier'}</Button>
        </form>)}
      <div className="grid sm:grid-cols-2 gap-3"><Field label="Nom affiché au client"><input value={n} onChange={e => setN(e.target.value)} className={FIELD} /></Field><Field label="Signature"><textarea value={s} onChange={e => setS(e.target.value)} className={`${FIELD} min-h-[90px]`} /></Field></div>
      <Button disabled={busy || !s.trim() || !n.trim()} onClick={() => faire(() => courrier.regler({ signature: s.trim(), nom: n.trim() }), 'Signature enregistrée')}>Enregistrer la signature</Button>
    </div>
  );
}
