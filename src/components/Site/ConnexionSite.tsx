import { useState } from 'react';
import { Button, Field, FIELD, MUTED, Section } from '../ui/kit';

export default function ConnexionSite() {
  const [mail, setMail] = useState(''), [mdp, setMdp] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const entrer = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await (await import('../../lib/siteVitrine')).connecter(mail, mdp); setMdp(''); }
    catch (x) { setErr(/network/.test((x as { code?: string }).code ?? '') ? 'Connexion impossible. Vérifie le réseau.' : 'Adresse ou mot de passe refusé.'); }
    finally { setBusy(false); }
  };
  return (
    <Section title="Compte administrateur du site"><form onSubmit={entrer} className="max-w-md space-y-3">
      <p className={`text-sm ${MUTED}`}>C'est le compte que tu utilises pour l'administration de curagevandaele.fr. À saisir une seule fois sur cet appareil ; le mot de passe n'est pas conservé ici.</p>
      <Field label="Adresse mail"><input type="email" autoComplete="username" className={FIELD} value={mail} onChange={e => setMail(e.target.value)} /></Field>
      <Field label="Mot de passe"><input type="password" autoComplete="current-password" className={FIELD} value={mdp} onChange={e => setMdp(e.target.value)} /></Field>
      {err && <p role="alert" className="text-sm text-[#A80016]">{err}</p>}
      <Button type="submit" kind="primary" disabled={busy || !mail || !mdp}>Se connecter</Button>
    </form></Section>
  );
}
