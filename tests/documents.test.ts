import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import * as X from 'xlsx';
import { nombreFr, sansBalises, versHtml } from '../src/lib/documents';

const f = (nom: string, octets?: Uint8Array) => ({ nom, type: 'doc' as const, octets: octets ?? new Uint8Array(readFileSync(new URL(`./fixtures/${nom}`, import.meta.url))) });
describe('documents lus dans l\'application', () => {
  it('ancien Word : titre, texte, tableau, dans l\'ordre', async () => {
    const h = await versHtml(f('ancien.doc'));
    expect(h).toMatch(/<h2>Travaux d'essai<\/h2>/); expect(h).toContain('coût 1 200 € et « guillemets ».');
    expect(h.match(/<table>/g)).toHaveLength(1); expect(h).toMatch(/<td>Poste<\/td><td>Quantité<\/td><\/tr>/); expect(h).toMatch(/<td>Curage ?<br>du fossé<\/td><td>40 m³<\/td>/); expect(h).toMatch(/<\/table><p>Après le tableau\.<\/p>/);
  });
  it('RTF, même renommé en .doc', async () => { const h = sansBalises(await versHtml({ ...f('ancien.rtf'), nom: 'x.doc' })); expect(h).toContain('Travaux d\'essai'); expect(h).toContain('coût 1 200 € et « guillemets »'); expect(h).toContain('40 m³'); expect(h).not.toMatch(/fonttbl|Times/); });
  it('Excel : nombres à la française, rien d\'actif', async () => {
    const w = X.utils.book_new(), s = X.utils.aoa_to_sheet([['Poste', 'Quantité', '<img src=x onerror=alert(1)>'], ['Fauche', 10940.5, new Date(Date.UTC(2030, 0, 15))]], { UTC: true }); s.B2.z = '#,##0.00'; X.utils.book_append_sheet(w, s, 'Prix');
    const h = await versHtml(f('prix.xlsx', new Uint8Array(X.write(w, { type: 'array', bookType: 'xlsx' })))); expect(h).toContain('10\u202f940,50'); expect(h).toContain('15/01/2030'); expect(h).not.toContain('<img');
    expect(nombreFr('1,000 €')).toBe('1\u202f000 €'); expect(nombreFr('12/25/26')).toBe('12/25/26');
  });
  it('fichier abîmé : erreur, pas de blocage', async () => { await expect(versHtml(f('x.doc', new Uint8Array(600)))).rejects.toThrow(); });
});
