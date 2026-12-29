// Printable page in its own window (PDF from the print dialog). Must be called straight from a tap.
export const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const SOCIETE = 'ETS Vandaele Marcel et Fils';
export function openPrint(title: string, subtitle: string, body: string): boolean {
  const w = window.open('', '_blank');
  if (!w) return false;
  const logo = new URL('logo-vandaele.svg', location.href.split('#')[0]).href;
  w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>
*{box-sizing:border-box}body{font-family:-apple-system,'Segoe UI',Arial,sans-serif;color:#1c1c1e;margin:0 auto;padding:28px;max-width:900px;font-size:13px}
header{display:flex;justify-content:space-between;gap:20px;align-items:flex-start;border-bottom:3px solid #2B6B4E;padding-bottom:14px;margin-bottom:18px}header img{height:52px}
h1{font-size:21px;margin:0 0 3px}h2{font-size:14px;margin:22px 0 6px;color:#1F3129}p{margin:0 0 6px}.m{color:#56635D}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th{text-align:left;font-size:11px;color:#56635D;border-bottom:1.5px solid #b9c7bf;padding:5px 7px}td{padding:5px 7px;border-bottom:1px solid #e3eae6;vertical-align:top}.r{text-align:right}tfoot td{font-weight:700;border-top:1.5px solid #1F3129;border-bottom:0}.we{background:#f3f7f5}
.no{margin:22px 0 0}.no button{padding:11px 24px;border:0;border-radius:99px;background:#0A6CFF;color:#fff;font-weight:600;font-size:14px}
.sig{display:flex;gap:30px;margin-top:34px}.sig div{flex:1;border-top:1px solid #999;padding-top:6px;height:80px}tr{break-inside:avoid}
@page{size:A4;margin:13mm}@media print{.no{display:none}body{padding:0;max-width:none}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body><header><div><h1>${esc(title)}</h1><p class="m">${esc(subtitle)}</p></div><img src="${logo}" alt="${SOCIETE}" onerror="this.outerHTML='<b>${SOCIETE}</b>'"></header>${body}<div class="no"><button onclick="window.print()">Imprimer ou enregistrer en PDF</button></div></body></html>`);
  w.document.close();
  return true;
}

export function download(name: string, content: string, mime: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` })); a.download = name;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// Opens the mail app with a ready text; the person reads it and sends it
export const mailto = (to: string | undefined, objet: string, corps: string) =>
  `mailto:${encodeURIComponent(to ?? '').replace(/%40/g, '@').replace(/%2C/gi, ',')}?subject=${encodeURIComponent(objet)}&body=${encodeURIComponent(corps.replace(/\n/g, '\r\n'))}`;
