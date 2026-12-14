// Nomi globali definiti in due file di www/js (gli script sono classici: il secondo sovrascrive il primo senza errori).
// È successo con punteggio (riproduzione intelligente contro dati della musica), VT (Telegram contro trascrizioni)
// e ordinePodcast. Le dichiarazioni globali stanno a inizio riga ("function nome(" o "var nome =").
// Uso: node prove/nomi-doppi.js
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'www', 'js'), dove = {};
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js') && f !== 'capacitor.js')) {
  fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((r, i) => {
    const m = r.match(/^(?:async\s+)?function\s+([\w$]+)\s*\(/) || r.match(/^(?:var|let|const)\s+([\w$]+)\s*=/);
    if (m) (dove[m[1]] = dove[m[1]] || []).push(f + ':' + (i + 1));
    const v = r.match(/^var\s+(.+);\s*$/); // "var A = 1, B = 2;" su una riga
    if (v && v[1].includes(',')) v[1].split(/,(?![^(\[{]*[)\]}])/).slice(1).forEach(p => { const n = p.trim().match(/^([\w$]+)\s*=/); if (n) (dove[n[1]] = dove[n[1]] || []).push(f + ':' + (i + 1)); });
  });
}
const doppi = Object.entries(dove).filter(([, l]) => new Set(l.map(x => x.split(':')[0])).size > 1);
doppi.forEach(([n, l]) => console.log('NO   ' + n + ' definito in ' + l.join(', ')));
console.log(doppi.length ? 'CI SONO ERRORI' : 'TUTTO OK (' + Object.keys(dove).length + ' nomi globali)');
process.exit(doppi.length ? 1 : 0);
