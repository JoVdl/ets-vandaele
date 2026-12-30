import { useState } from 'react';
import { poserCle } from '../../lib/coffre';
import { Button, FIELD, toastError } from '../ui/kit';

export function OuvrirPlan() {
  const [t, setT] = useState('');
  return (
    <form onSubmit={e => { e.preventDefault(); if (!poserCle(t)) toastError('Ce lien n\'est pas complet. Copie-le en entier.'); }} className="flex gap-2 max-w-md mx-auto">
      <input value={t} onChange={e => setT(e.target.value)} placeholder="Coller le lien privé" aria-label="Lien privé du plan" className={FIELD} /><Button kind="primary" type="submit" disabled={!t.trim()}>Ouvrir</Button>
    </form>
  );
}
